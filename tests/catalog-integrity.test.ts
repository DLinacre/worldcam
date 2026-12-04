import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateCameraRecord, validateProvider } from '@/lib/validation';
import type { CameraProvider, CatalogPayload } from '@/lib/types';

const providersPath = path.join(process.cwd(), 'public/data/providers.json');
const catalogPath = path.join(process.cwd(), 'public/data/catalog.json');

describe('Committed Global Camera Catalog Integrity Audit', () => {
  const providers = JSON.parse(fs.readFileSync(providersPath, 'utf8')) as CameraProvider[];
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8')) as CatalogPayload;
  const providersById = new Map(providers.map((p) => [p.id, p]));

  it('validates every registered camera provider for legal, keyless, and HTTPS compliance', () => {
    expect(providers.length).toBeGreaterThanOrEqual(25);
    const seenIds = new Set<string>();

    for (const provider of providers) {
      expect(seenIds.has(provider.id)).toBe(false);
      seenIds.add(provider.id);

      const res = validateProvider(provider);
      expect(res.errors).toEqual([]);
      expect(res.valid).toBe(true);
    }
  });

  it('validates all camera records for real coordinates, unique IDs, valid providers, and zero mock URLs', () => {
    expect(catalog.cameras.length).toBeGreaterThan(5000);
    const seenCameraIds = new Set<string>();

    for (const cam of catalog.cameras) {
      expect(seenCameraIds.has(cam.id)).toBe(false);
      seenCameraIds.add(cam.id);

      const res = validateCameraRecord(cam, providersById);
      if (!res.valid) {
        throw new Error(`Invalid camera ${cam.id}: ${res.errors.join('; ')}`);
      }
    }
  });

  it('includes verified feeds across HLS, MJPEG, MP4, Image, Official Embed, and External Link modes', () => {
    const counts = catalog.summary.playbackTypeCounts;
    expect(counts.hls).toBeGreaterThan(100);
    expect(counts.mjpeg).toBeGreaterThan(20);
    expect(counts.mp4).toBeGreaterThan(100);
    expect(counts.image).toBeGreaterThan(1000);
    expect(counts.embed).toBeGreaterThan(10);
    expect(counts.external).toBeGreaterThan(5);
  });

  it('maintains exact mathematical consistency between summary metrics and camera records', () => {
    expect(catalog.summary.totalRegisteredCameras).toBe(catalog.cameras.length);
    const sumStatuses =
      catalog.summary.verifiedPlayableFeeds +
      catalog.summary.dynamicLiveFeeds +
      catalog.summary.externalLinkOnlyCameras +
      catalog.summary.knownUnavailableCameras;
    expect(sumStatuses).toBe(catalog.cameras.length);
    expect(catalog.summary.supportedCountriesCount).toBeGreaterThanOrEqual(20);
  });
});
