import { describe, expect, it } from 'vitest';
import {
  isSafePublicUrl,
  validateCameraRecord,
  validateProvider,
} from '@/lib/validation';
import type { CameraProvider, CameraRecord } from '@/lib/types';

describe('URL & Legal Compliance Validation', () => {
  it('accepts clean HTTPS public URLs', () => {
    const res = isSafePublicUrl('https://weathercam.digitraffic.fi/C0150301.jpg');
    expect(res.valid).toBe(true);
    expect(res.errors).toHaveLength(0);
  });

  it('rejects plain HTTP when HTTPS is required', () => {
    const res = isSafePublicUrl('http://cctv.cirebonkota.go.id/stream.m3u8', {
      requireHttps: true,
    });
    expect(res.valid).toBe(false);
  });

  it('rejects embedded credentials, localhost, mock domains, and session tokens', () => {
    expect(isSafePublicUrl('https://user:pass@camera.gov/live.m3u8').valid).toBe(false);
    expect(isSafePublicUrl('https://localhost:3000/stream.m3u8').valid).toBe(false);
    expect(isSafePublicUrl('https://example.com/mock.jpg').valid).toBe(false);
    expect(isSafePublicUrl('https://cam.gov/live.m3u8?token=secret123').valid).toBe(false);
    expect(isSafePublicUrl('https://cam.gov/live.jpg?apikey=paid_key').valid).toBe(false);
  });

  it('enforces embedPermitted=false providers to use external playbackType', () => {
    const restrictedProvider: CameraProvider = {
      id: 'restricted-prov',
      name: 'Restricted Volcano Portal',
      operator: 'National Volcano Institute',
      country: 'Italy',
      countryCode: 'IT',
      website: 'https://www.ct.ingv.it/',
      termsUrl: 'https://www.ct.ingv.it/organizzazione/crediti',
      license: 'Institutional Terms (No redistribution)',
      attribution: 'National Volcano Institute',
      embedPermitted: false,
      playbackTypes: ['external'],
      requiresApiKey: false,
      requiresRegistration: false,
      corsNote: 'No hotlinking allowed',
      verificationMethod: 'Terms review',
      lastVerifiedAt: '2026-12-04T10:00:00Z',
    };

    expect(validateProvider(restrictedProvider).valid).toBe(true);

    const map = new Map([[restrictedProvider.id, restrictedProvider]]);

    const illegalHotlinkCam: CameraRecord = {
      id: 'bad-cam',
      name: 'Etna Crater',
      country: 'Italy',
      countryCode: 'IT',
      city: 'Sicily',
      lat: 37.75,
      lon: 14.99,
      category: 'volcano',
      providerId: 'restricted-prov',
      sourceUrl: 'https://www.ct.ingv.it/',
      playbackUrl: 'https://www.ct.ingv.it/cam.jpg',
      playbackType: 'image',
      status: 'verified',
      verifiedAt: '2026-12-04T10:00:00Z',
    };

    const illegalRes = validateCameraRecord(illegalHotlinkCam, map);
    expect(illegalRes.valid).toBe(false);

    const compliantExternalCam: CameraRecord = {
      ...illegalHotlinkCam,
      playbackType: 'external',
      status: 'external_only',
    };
    expect(validateCameraRecord(compliantExternalCam, map).valid).toBe(true);
  });
});
