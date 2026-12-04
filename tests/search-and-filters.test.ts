import { describe, expect, it } from 'vitest';
import {
  BARNSLEY_CENTER,
  buildPresetState,
  camerasToGeoJson,
  DEFAULT_FILTERS,
  detectActivePreset,
  filterCameras,
  findNearestCameras,
  getDeliveryBadge,
  haversineKm,
} from '@/lib/catalog';
import { searchGazetteer } from '@/lib/gazetteer';
import type { CameraRecord } from '@/lib/types';

const SAMPLE_CAMERAS: CameraRecord[] = [
  {
    id: 'cam-london',
    name: 'Westminster Bridge Approach',
    country: 'United Kingdom',
    countryCode: 'GB',
    ukNation: 'England',
    ukRegion: 'London',
    city: 'London',
    lat: 51.5007,
    lon: -0.1246,
    category: 'city',
    providerId: 'tfl-jamcams',
    sourceUrl: 'https://tfl.gov.uk/traffic/status/',
    playbackUrl: 'https://s3-eu-west-1.amazonaws.com/jamcams.tfl.gov.uk/00001.mp4',
    playbackType: 'mp4',
    refreshSeconds: 300,
    status: 'verified',
    verificationLevel: 'playback_verified',
    verifiedAt: '2026-12-04T10:00:00Z',
    featured: true,
  },
  {
    id: 'cam-wakefield',
    name: 'Wakefield Cathedral Peregrine Spire Cam',
    country: 'United Kingdom',
    countryCode: 'GB',
    ukNation: 'England',
    ukRegion: 'Yorkshire and the Humber',
    ukSubRegion: 'West Yorkshire',
    city: 'Wakefield',
    lat: 53.683,
    lon: -1.4966,
    category: 'wildlife',
    providerId: 'yorkshire-live-uk',
    sourceUrl: 'https://www.youtube.com/watch?v=y2wUAK1yvQE',
    playbackUrl: 'https://www.youtube-nocookie.com/embed/y2wUAK1yvQE',
    playbackType: 'embed',
    status: 'verified',
    verificationMethod: 'youtube_iframe_api',
    verificationLevel: 'continuous_live_verified',
    verifiedAt: '2026-12-04T10:00:00Z',
  },
  {
    id: 'cam-barnsley-m1',
    name: 'M1 J37 Barnsley / Dodworth Strategic Traffic Portal',
    country: 'United Kingdom',
    countryCode: 'GB',
    ukNation: 'England',
    ukRegion: 'Yorkshire and the Humber',
    ukSubRegion: 'South Yorkshire',
    city: 'Barnsley',
    lat: 53.5495,
    lon: -1.523,
    category: 'traffic',
    providerId: 'national-highways-uk',
    sourceUrl: 'https://www.trafficengland.com/',
    playbackUrl: 'https://www.trafficengland.com/',
    playbackType: 'external',
    status: 'external_only',
    verifiedAt: '2026-12-04T10:00:00Z',
  },
  {
    id: 'cam-kyoto',
    name: 'Fushimi Inari Taisha Shrine',
    country: 'Japan',
    countryCode: 'JP',
    city: 'Kyoto',
    lat: 34.9672,
    lon: 135.773,
    category: 'scenic',
    providerId: 'kyoto-tourism-jp',
    sourceUrl: 'https://www.youtube.com/watch?v=MMeBDRfRHyA',
    playbackUrl: 'https://www.youtube-nocookie.com/embed/MMeBDRfRHyA',
    playbackType: 'embed',
    status: 'verified',
    verificationMethod: 'youtube_iframe_api',
    verificationLevel: 'continuous_live_verified',
    verifiedAt: '2026-12-04T10:00:00Z',
  },
];

describe('Search, UK Regional Filtering, Geospatial Radius & Gazetteer Logic', () => {
  it('filters by UK nation, UK region, Yorkshire sub-region, delivery mode, and radius around Barnsley', () => {
    expect(
      filterCameras(SAMPLE_CAMERAS, {
        ...DEFAULT_FILTERS,
        countryCode: 'GB',
        ukRegion: 'Yorkshire and the Humber',
      })
    ).toHaveLength(2);

    expect(
      filterCameras(SAMPLE_CAMERAS, {
        ...DEFAULT_FILTERS,
        countryCode: 'GB',
        ukSubRegion: 'South Yorkshire',
      })[0].id
    ).toBe('cam-barnsley-m1');

    // Truthful deliveryMode separation: mp4 is refreshing_clip, embed is live_video
    expect(
      filterCameras(SAMPLE_CAMERAS, {
        ...DEFAULT_FILTERS,
        deliveryMode: 'refreshing_clip',
      })[0].id
    ).toBe('cam-london');

    expect(
      filterCameras(SAMPLE_CAMERAS, {
        ...DEFAULT_FILTERS,
        deliveryMode: 'live_video',
      })
    ).toHaveLength(2);

    // Radius 25 km around Barnsley sorted nearest first: Barnsley M1 (~2.9 km) then Wakefield (~14.5 km)
    const nearby25 = filterCameras(SAMPLE_CAMERAS, {
      ...DEFAULT_FILTERS,
      nearbyLat: BARNSLEY_CENTER.lat,
      nearbyLon: BARNSLEY_CENTER.lon,
      radiusKm: 25,
      sortByNearest: true,
    });
    expect(nearby25.map((c) => c.id)).toEqual(['cam-barnsley-m1', 'cam-wakefield']);
  });

  it('distinguishes LIVE VIDEO vs REFRESHING VIDEO CLIP vs LOOPING VIDEO CLIP vs UNVERIFIED vs OFFICIAL EXTERNAL LINK badges truthfully', () => {
    expect(getDeliveryBadge(SAMPLE_CAMERAS[0]).shortLabel).toBe('REFRESHING VIDEO CLIP');
    expect(
      getDeliveryBadge({ ...SAMPLE_CAMERAS[0], refreshSeconds: undefined }).shortLabel
    ).toBe('LOOPING VIDEO CLIP');
    expect(getDeliveryBadge(SAMPLE_CAMERAS[1]).shortLabel).toBe('LIVE VIDEO');
    expect(
      getDeliveryBadge({
        ...SAMPLE_CAMERAS[1],
        verificationMethod: 'youtube_oembed',
        verificationLevel: 'thumbnail_verified',
      }).shortLabel
    ).toBe('UNVERIFIED');
    expect(getDeliveryBadge(SAMPLE_CAMERAS[2]).shortLabel).toBe('OFFICIAL EXTERNAL LINK');
  });

  it('builds and detects Barnsley, Yorkshire, England, UK, and World region presets cleanly', () => {
    for (const preset of ['barnsley', 'south_yorkshire', 'yorkshire', 'england', 'uk', 'world'] as const) {
      const built = buildPresetState(preset);
      expect(detectActivePreset(built.filters)).toBe(preset);
    }
  });

  it('computes accurate Haversine distances and nearest cameras', () => {
    const barnsleyToWakefieldKm = haversineKm(
      BARNSLEY_CENTER.lat,
      BARNSLEY_CENTER.lon,
      53.683,
      -1.4966
    );
    expect(barnsleyToWakefieldKm).toBeGreaterThan(13);
    expect(barnsleyToWakefieldKm).toBeLessThan(16);

    const nearest = findNearestCameras(SAMPLE_CAMERAS, 51.5074, -0.1278, 2, 500);
    expect(nearest[0].camera.id).toBe('cam-london');
  });

  it('converts camera records into valid MapLibre GeoJSON features', () => {
    const fc = camerasToGeoJson(SAMPLE_CAMERAS);
    expect(fc.type).toBe('FeatureCollection');
    expect(fc.features).toHaveLength(4);
  });

  it('resolves Barnsley, Penistone, Yorkshire, England, and global places via built-in gazetteer', () => {
    expect(searchGazetteer('Barnsley')[0].name).toBe('Barnsley');
    expect(searchGazetteer('Penistone')[0].name).toContain('Penistone');
    expect(searchGazetteer('South Yorkshire')[0].countryCode).toBe('GB');
    expect(searchGazetteer('Reykjavik')[0].countryCode).toBe('IS');
  });
});
