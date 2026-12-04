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

describe('Committed Global & UK Regional Camera Catalog Integrity Audit (v2.2)', () => {
  const providers = JSON.parse(fs.readFileSync(providersPath, 'utf8')) as CameraProvider[];
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8')) as CatalogPayload;
  const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8')) as {
    schemaVersion: string;
    archives: Array<{ id: string; commitSha: string; sha256: string }>;
  };
  const providersById = new Map(providers.map((p) => [p.id, p]));

  it('maintains single-source-of-truth parity between src/data/providers.ts and public/data/providers.json', () => {
    expect(CAMERA_PROVIDERS).toEqual(providers);
    expect(providers.length).toBeGreaterThanOrEqual(54);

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
    expect(catalog.cameras.length).toBeGreaterThan(8000);
    const seenCameraIds = new Set<string>();

    for (const cam of catalog.cameras) {
      expect(seenCameraIds.has(cam.id)).toBe(false);
      seenCameraIds.add(cam.id);

      const res = validateCameraRecord(cam, providersById);
      if (!res.valid) {
        throw new Error(`Invalid camera ${cam.id}: ${res.errors.join('; ')}`);
      }

      // Ensure restricted operators and plain-HTTP/paid sources are never embedded in-page
      if (cam.playbackUrl && cam.playbackType !== 'external') {
        expect(cam.playbackUrl).not.toContain('webcams.nyctmc.org');
        expect(cam.playbackUrl).not.toContain('webcamromania.ro');
        expect(cam.playbackUrl).not.toContain('cam3.nmtf.co.uk');
        expect(cam.playbackUrl).not.toContain('data.nottinghamtravelwise.org.uk');
        expect(cam.playbackUrl).not.toContain('blacksabbathbench.co.uk');
        expect(cam.playbackUrl).not.toContain('farsondigitalwatercams.com');
      }
    }
  });

  it('covers all 7 continents and >= 30 countries across HLS, MJPEG, MP4, Image, Embed, and External modes', () => {
    const counts = catalog.summary.playbackTypeCounts;
    expect(counts.hls).toBeGreaterThan(100);
    expect(counts.mjpeg).toBeGreaterThan(20);
    expect(counts.mp4).toBeGreaterThan(100);
    expect(counts.image).toBeGreaterThan(1000);
    expect(counts.embed).toBeGreaterThan(40);
    expect(counts.external).toBeGreaterThanOrEqual(20);

    expect(catalog.summary.supportedContinentsCount).toBe(7);
    expect(catalog.summary.supportedCountriesCount).toBeGreaterThanOrEqual(30);
  });

  it('provides verified in-page playable coverage across all 4 UK nations, all 9 English regions, Yorkshire, and Barnsley proximity rings', () => {
    const uk = catalog.summary.ukCoverage;
    expect(uk).toBeDefined();
    expect(uk!.totalUkRegistered).toBeGreaterThanOrEqual(940);
    expect(uk!.totalUkPlayable).toBeGreaterThanOrEqual(910);
    expect(uk!.totalUkLiveVideo).toBeGreaterThanOrEqual(3);
    expect(uk!.totalUkLiveVideo + (uk!.totalUkEmbedPermitted ?? 0)).toBeGreaterThanOrEqual(50);
    expect(uk!.totalUkRefreshingClips).toBeGreaterThanOrEqual(790);
    expect(uk!.totalUkSnapshots).toBeGreaterThanOrEqual(55);
    expect(uk!.totalUkExternalOnly).toBeGreaterThanOrEqual(25);

    // All 4 UK nations have verified in-page playable cameras
    expect(uk!.nations).toHaveLength(4);
    for (const nation of uk!.nations) {
      expect(nation.playable).toBeGreaterThan(0);
    }

    // All 9 English regions have verified in-page playable cameras
    expect(uk!.englishRegions).toHaveLength(9);
    for (const reg of uk!.englishRegions) {
      expect(reg.playable).toBeGreaterThan(0);
    }

    // All 4 Yorkshire sub-regions are represented
    expect(uk!.yorkshireSubRegions).toHaveLength(4);

    // Proximity from Barnsley (53.5526, -1.4797)
    expect(uk!.nearestPlayableToBarnsleyName).toBeTruthy();
    expect(uk!.nearestPlayableToBarnsleyKm).toBeLessThan(20);
    const ring50 = uk!.proximityFromBarnsley.find((r) => r.radiusKm === 50);
    expect(ring50?.playable).toBeGreaterThanOrEqual(8);
  });

  it('maintains exact mathematical consistency across live video, embed-permitted, refreshing video clips, snapshots, verification tiers, and total counts', () => {
    const summaryCheck = validateCatalogSummary(catalog);
    expect(summaryCheck.errors).toEqual([]);
    expect(summaryCheck.valid).toBe(true);

    const vb = catalog.summary.verificationBreakdown;
    expect(vb).toBeDefined();
    expect(
      vb!.continuousLiveVerified +
        vb!.playbackVerified +
        vb!.playerLoadedOnly +
        vb!.embedPermittedOnly +
        vb!.thumbnailVerifiedOnly +
        vb!.metadataVerifiedOnly +
        vb!.unverified
    ).toBe(catalog.summary.totalRegisteredCameras);

    // Every camera counted in liveVideoCameras MUST be continuous_live_verified with browserVerified=true
    expect(vb!.continuousLiveVerified).toBe(catalog.summary.liveVideoCameras);
    for (const cam of catalog.cameras) {
      if (cam.verificationLevel === 'continuous_live_verified') {
        expect(cam.browserVerified).toBe(true);
        expect(cam.verificationMethod).not.toBe('youtube_oembed');
      }
      if (cam.status === 'external_only') {
        expect(cam.browserVerified).toBe(false);
      }
    }
  });
});
