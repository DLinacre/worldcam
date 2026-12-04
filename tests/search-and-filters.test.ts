import { describe, expect, it } from 'vitest';
import {
  camerasToGeoJson,
  DEFAULT_FILTERS,
  filterCameras,
  findNearestCameras,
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
    city: 'London',
    lat: 51.5007,
    lon: -0.1246,
    category: 'city',
    providerId: 'tfl-jamcams',
    sourceUrl: 'https://tfl.gov.uk/traffic/status/',
    playbackUrl: 'https://s3-eu-west-1.amazonaws.com/jamcams.tfl.gov.uk/00001.mp4',
    playbackType: 'mp4',
    status: 'verified',
    verifiedAt: '2026-12-04T10:00:00Z',
    featured: true,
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
    verifiedAt: '2026-12-04T10:00:00Z',
  },
  {
    id: 'cam-etna',
    name: 'Mount Etna Summit Surveillance',
    country: 'Italy',
    countryCode: 'IT',
    city: 'Catania, Sicily',
    lat: 37.7194,
    lon: 15.0036,
    category: 'volcano',
    providerId: 'ingv-it',
    sourceUrl: 'https://www.ct.ingv.it/sezioniesterne/StreamingEtna.php',
    playbackUrl: 'https://www.ct.ingv.it/sezioniesterne/StreamingEtna.php',
    playbackType: 'external',
    status: 'external_only',
    verifiedAt: '2026-12-04T10:00:00Z',
  },
];

describe('Search, Filtering, Geospatial & Gazetteer Logic', () => {
  it('filters by multi-word query, country, category, format, and playable-only flag', () => {
    expect(
      filterCameras(SAMPLE_CAMERAS, { ...DEFAULT_FILTERS, query: 'fushimi kyoto' })
    ).toHaveLength(1);

    expect(
      filterCameras(SAMPLE_CAMERAS, { ...DEFAULT_FILTERS, countryCode: 'GB' })[0].id
    ).toBe('cam-london');

    expect(
      filterCameras(SAMPLE_CAMERAS, { ...DEFAULT_FILTERS, onlyPlayable: true })
    ).toHaveLength(2);

    expect(
      filterCameras(SAMPLE_CAMERAS, { ...DEFAULT_FILTERS, category: 'volcano' })[0].id
    ).toBe('cam-etna');
  });

  it('computes accurate Haversine distances and nearest cameras', () => {
    const londonToParisKm = haversineKm(51.5074, -0.1278, 48.8566, 2.3522);
    expect(londonToParisKm).toBeGreaterThan(330);
    expect(londonToParisKm).toBeLessThan(360);

    const nearest = findNearestCameras(SAMPLE_CAMERAS, 51.5074, -0.1278, 2, 500);
    expect(nearest).toHaveLength(1);
    expect(nearest[0].camera.id).toBe('cam-london');
  });

  it('converts camera records into valid MapLibre GeoJSON features', () => {
    const fc = camerasToGeoJson(SAMPLE_CAMERAS);
    expect(fc.type).toBe('FeatureCollection');
    expect(fc.features).toHaveLength(3);
    expect(fc.features[0].geometry.coordinates).toEqual([-0.1246, 51.5007]);
  });

  it('resolves countries, cities, and landmarks via built-in gazetteer', () => {
    const hits = searchGazetteer('Reykjavik');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].countryCode).toBe('IS');
  });
});
