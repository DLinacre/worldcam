import { NextRequest, NextResponse } from 'next/server';
import { filterCameras, findNearestCameras } from '@/lib/catalog';
import { getServerCatalog, getServerProviders } from '@/lib/server-catalog';
import type {
  CameraCategory,
  Continent,
  FilterState,
  PlaybackType,
  StreamDeliveryFilter,
  UkNation,
} from '@/lib/types';

const ALLOWED_CATEGORIES = new Set<string>([
  'all',
  'traffic',
  'weather',
  'scenic',
  'volcano',
  'observatory',
  'water',
  'wildlife',
  'city',
]);

const ALLOWED_FORMATS = new Set<string>([
  'all',
  'hls',
  'mjpeg',
  'mp4',
  'image',
  'embed',
  'external',
]);

const ALLOWED_DELIVERY = new Set<string>([
  'all',
  'live_video',
  'refreshing_clip',
  'snapshot',
]);

const ALLOWED_CONTINENTS = new Set<string>([
  'all',
  'North America',
  'South America',
  'Europe',
  'Asia',
  'Africa',
  'Oceania',
  'Antarctica',
]);

const ALLOWED_UK_NATIONS = new Set<string>([
  'all',
  'England',
  'Scotland',
  'Wales',
  'Northern Ireland',
]);

export async function GET(request: NextRequest) {
  const catalog = getServerCatalog();
  const providers = getServerProviders();
  const providersById = new Map(providers.map((p) => [p.id, p]));

  const sp = request.nextUrl.searchParams;
  const id = sp.get('id');
  if (id) {
    const cam = catalog.cameras.find((c) => c.id === id);
    if (!cam) {
      return NextResponse.json({ error: 'Camera not found' }, { status: 404 });
    }
    return NextResponse.json(
      {
        camera: cam,
        provider: providersById.get(cam.providerId) ?? null,
      },
      {
        headers: {
          'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
        },
      }
    );
  }

  // Strict pagination parameter validation
  const rawLimit = sp.get('limit');
  const limit = rawLimit === null ? 50 : Number(rawLimit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 500) {
    return NextResponse.json(
      { error: 'Invalid limit parameter: must be an integer between 1 and 500' },
      { status: 400 }
    );
  }

  const rawOffset = sp.get('offset');
  const offset = rawOffset === null ? 0 : Number(rawOffset);
  if (!Number.isInteger(offset) || offset < 0) {
    return NextResponse.json(
      { error: 'Invalid offset parameter: must be a non-negative integer' },
      { status: 400 }
    );
  }

  const category = sp.get('category') || 'all';
  if (!ALLOWED_CATEGORIES.has(category)) {
    return NextResponse.json(
      { error: `Invalid category "${category}"` },
      { status: 400 }
    );
  }

  const format = sp.get('format') || 'all';
  if (!ALLOWED_FORMATS.has(format)) {
    return NextResponse.json(
      { error: `Invalid format "${format}"` },
      { status: 400 }
    );
  }

  const delivery = sp.get('delivery') || 'all';
  if (!ALLOWED_DELIVERY.has(delivery)) {
    return NextResponse.json(
      {
        error: `Invalid delivery "${delivery}": expected all, live_video, refreshing_clip, or snapshot`,
      },
      { status: 400 }
    );
  }

  const continent = sp.get('continent') || 'all';
  if (!ALLOWED_CONTINENTS.has(continent)) {
    return NextResponse.json(
      { error: `Invalid continent "${continent}"` },
      { status: 400 }
    );
  }

  const ukNation = sp.get('ukNation') || 'all';
  if (!ALLOWED_UK_NATIONS.has(ukNation)) {
    return NextResponse.json(
      { error: `Invalid ukNation "${ukNation}"` },
      { status: 400 }
    );
  }

  const filters: FilterState = {
    query: sp.get('q') || '',
    continent: continent as Continent | 'all',
    countryCode: sp.get('country') || 'all',
    ukNation: ukNation as UkNation | 'all',
    ukRegion: sp.get('ukRegion') || 'all',
    ukSubRegion: sp.get('ukSubRegion') || 'all',
    city: sp.get('city') || 'all',
    category: category as CameraCategory | 'all',
    playbackType: format as PlaybackType | 'all',
    deliveryMode: delivery as StreamDeliveryFilter,
    providerId: sp.get('provider') || 'all',
    onlyPlayable: sp.get('onlyPlayable') === 'true',
  };

  const latParam = sp.get('lat');
  const lonParam = sp.get('lon');
  if (latParam !== null || lonParam !== null) {
    if (latParam === null || lonParam === null) {
      return NextResponse.json(
        { error: 'Both lat and lon parameters are required for proximity search' },
        { status: 400 }
      );
    }
    const lat = Number(latParam);
    const lon = Number(lonParam);
    if (
      !Number.isFinite(lat) ||
      lat < -90 ||
      lat > 90 ||
      !Number.isFinite(lon) ||
      lon < -180 ||
      lon > 180
    ) {
      return NextResponse.json(
        { error: 'Invalid lat/lon coordinates: lat must be [-90, 90] and lon [-180, 180]' },
        { status: 400 }
      );
    }
    const rawRadius = sp.get('radiusKm');
    const radiusKm = rawRadius === null ? 1500 : Number(rawRadius);
    if (!Number.isFinite(radiusKm) || radiusKm <= 0 || radiusKm > 20050) {
      return NextResponse.json(
        { error: 'Invalid radiusKm parameter: must be between 1 and 20050' },
        { status: 400 }
      );
    }
    const prefiltered = filterCameras(catalog.cameras, filters, providersById);
    const nearest = findNearestCameras(prefiltered, lat, lon, offset + limit, radiusKm);
    const page = nearest.slice(offset, offset + limit);
    return NextResponse.json(
      {
        totalMatched: nearest.length,
        offset,
        limit,
        hasMore: offset + limit < nearest.length,
        results: page,
      },
      {
        headers: {
          'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
        },
      }
    );
  }

  const matched = filterCameras(catalog.cameras, filters, providersById);
  const etag = `W/"wc-${catalog.version}-${catalog.generatedAt}-${matched.length}-${offset}-${limit}"`;

  if (request.headers.get('if-none-match') === etag) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: etag,
        'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
      },
    });
  }

  return NextResponse.json(
    {
      totalMatched: matched.length,
      offset,
      limit,
      hasMore: offset + limit < matched.length,
      cameras: matched.slice(offset, offset + limit),
    },
    {
      headers: {
        ETag: etag,
        'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
      },
    }
  );
}
