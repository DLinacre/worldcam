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

  it('forbids claiming continuous_live_verified from youtube_oembed, mp4 clips, snapshots, or external links', () => {
    const embedProvider: CameraProvider = {
      id: 'yt-prov',
      name: 'Public Live Channel',
      operator: 'Public Broadcaster',
      country: 'United Kingdom',
      countryCode: 'GB',
      website: 'https://www.youtube.com/',
      termsUrl: 'https://www.youtube.com/t/terms',
      license: 'YouTube Standard Embed',
      attribution: 'Public Broadcaster',
      embedPermitted: true,
      playbackTypes: ['embed', 'mp4', 'image', 'external'],
      requiresApiKey: false,
      requiresRegistration: false,
      corsNote: 'Iframe embed permitted',
      verificationMethod: 'YouTube IFrame API',
      lastVerifiedAt: '2026-12-04T10:00:00Z',
    };
    const map = new Map([[embedProvider.id, embedProvider]]);

    const baseEmbed: CameraRecord = {
      id: 'gb-test-yt',
      name: 'Sheffield Weather Cam',
      country: 'United Kingdom',
      countryCode: 'GB',
      city: 'Sheffield',
      lat: 53.4153,
      lon: -1.4336,
      category: 'weather',
      providerId: 'yt-prov',
      sourceUrl: 'https://www.youtube.com/watch?v=o8fTmQErIko',
      playbackUrl: 'https://www.youtube-nocookie.com/embed/o8fTmQErIko',
      playbackType: 'embed',
      status: 'verified',
      verificationMethod: 'youtube_iframe_api',
      verificationLevel: 'continuous_live_verified',
      verifiedAt: '2026-12-04T15:00:00Z',
    };

    expect(validateCameraRecord(baseEmbed, map).valid).toBe(true);

    // oEmbed alone must never claim continuous_live_verified
    expect(
      validateCameraRecord(
        { ...baseEmbed, verificationMethod: 'youtube_oembed' },
        map
      ).valid
    ).toBe(false);

    // MP4 clip must never claim continuous_live_verified
    expect(
      validateCameraRecord(
        {
          ...baseEmbed,
          playbackType: 'mp4',
          playbackUrl: 'https://s3-eu-west-1.amazonaws.com/jamcams.tfl.gov.uk/00001.mp4',
          verificationMethod: 'browser_video',
        },
        map
      ).valid
    ).toBe(false);

    // Snapshot image must never claim continuous_live_verified
    expect(
      validateCameraRecord(
        {
          ...baseEmbed,
          playbackType: 'image',
          playbackUrl: 'https://weathercam.digitraffic.fi/C0150301.jpg',
          verificationMethod: 'browser_img',
        },
        map
      ).valid
    ).toBe(false);
  });
});
