import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  validateCameraRecord,
  validateCatalogSummary,
  validateProvider,
} from '@/lib/validation';
import { CAMERA_PROVIDERS } from '@/data/providers';
import type { CameraProvider, CatalogPayload } from '@/lib/types';

const providersPath = path.join(process.cwd(), 'public/data/providers.json');
const catalogPath = path.join(process.cwd(), 'public/data/catalog.json');
const lockPath = path.join(process.cwd(), 'data/upstream/sources-lock.json');

describe('Committed Global Camera Catalog Integrity & Provenance Audit (v2.0)', () => {
  const providers = JSON.parse(fs.readFileSync(providersPath, 'utf8')) as CameraProvider[];
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8')) as CatalogPayload;
  const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8')) as {
    schemaVersion: string;
    archives: Array<{ id: string; commitSha: string; sha256: string }>;
  };
  const providersById = new Map(providers.map((p) => [p.id, p]));

  it('maintains single-source-of-truth parity between src/data/providers.ts and public/data/providers.json', () => {
    expect(CAMERA_PROVIDERS).toEqual(providers);
    expect(providers.length).toBeGreaterThanOrEqual(35);

    const seenIds = new Set<string>();
    for (const provider of providers) {
      expect(seenIds.has(provider.id)).toBe(false);
      seenIds.add(provider.id);

      const res = validateProvider(provider);
      expect(res.errors).toEqual([]);
      expect(res.valid).toBe(true);
    }
  });

  it('locks upstream GitHub archives by 40-char commit SHA and 64-char SHA-256 digest', () => {
    expect(lock.archives.length).toBeGreaterThanOrEqual(3);
    for (const arch of lock.archives) {
      expect(arch.commitSha).toMatch(/^[a-f0-9]{40}$/);
      expect(arch.sha256).toMatch(/^[a-f0-9]{64}$/);
    }
    expect(catalog.provenance?.upstreamArchives.length).toBe(lock.archives.length);
  });

  it('validates all camera records for real coordinates, unique IDs, valid providers, and zero restricted hotlinks', () => {
    expect(catalog.cameras.length).toBeGreaterThan(5000);
    const seenCameraIds = new Set<string>();

    for (const cam of catalog.cameras) {
      expect(seenCameraIds.has(cam.id)).toBe(false);
      seenCameraIds.add(cam.id);

      const res = validateCameraRecord(cam, providersById);
      if (!res.valid) {
        throw new Error(`Invalid camera ${cam.id}: ${res.errors.join('; ')}`);
      }

      // Ensure NYC DOT and webcamromania.ro are never hotlinked in-page
      if (cam.playbackUrl && cam.playbackType !== 'external') {
        expect(cam.playbackUrl).not.toContain('webcams.nyctmc.org');
        expect(cam.playbackUrl).not.toContain('webcamromania.ro');
      }
    }
  });

  it('covers all 7 continents and >= 28 countries across HLS, MJPEG, MP4, Image, Embed, and External modes', () => {
    const counts = catalog.summary.playbackTypeCounts;
    expect(counts.hls).toBeGreaterThan(100);
    expect(counts.mjpeg).toBeGreaterThan(20);
    expect(counts.mp4).toBeGreaterThan(100);
    expect(counts.image).toBeGreaterThan(1000);
    expect(counts.embed).toBeGreaterThan(15);
    expect(counts.external).toBeGreaterThanOrEqual(8);

    expect(catalog.summary.supportedContinentsCount).toBe(7);
    expect(catalog.summary.supportedCountriesCount).toBeGreaterThanOrEqual(28);
  });

  it('maintains exact mathematical consistency across live video, static snapshot, dynamic snapshot, and total counts', () => {
    const summaryCheck = validateCatalogSummary(catalog);
    expect(summaryCheck.errors).toEqual([]);
    expect(summaryCheck.valid).toBe(true);
  });
});
