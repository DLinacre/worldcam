import type { CameraProvider } from '@/lib/types';
import rawProviders from '../../data/upstream/providers-registry.json';

export const VERIFIED_TIMESTAMP = '2026-12-04T12:00:00Z';

/**
 * Single authoritative legal, attribution, and technical registry of every camera source in WorldCam.
 * Imported directly from data/upstream/providers-registry.json so build scripts, server APIs, and UI
 * never drift out of sync.
 */
export const CAMERA_PROVIDERS: CameraProvider[] = rawProviders as CameraProvider[];

export const PROVIDERS_BY_ID = new Map<string, CameraProvider>(
  CAMERA_PROVIDERS.map((p) => [p.id, p])
);
