import { NextRequest, NextResponse } from 'next/server';
import { filterCameras, findNearestCameras } from '@/lib/catalog';
import { getServerCatalog, getServerProviders } from '@/lib/server-catalog';
import type { CameraCategory, FilterState, PlaybackType } from '@/lib/types';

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
    return NextResponse.json({
      camera: cam,
      provider: providersById.get(cam.providerId) ?? null,
    });
  }

  const latParam = sp.get('lat');
  const lonParam = sp.get('lon');
  const limit = Math.min(Math.max(Number(sp.get('limit') || '50'), 1), 250);

  if (latParam !== null && lonParam !== null) {
    const lat = Number(latParam);
    const lon = Number(lonParam);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return NextResponse.json({ error: 'Invalid lat/lon coordinates' }, { status: 400 });
    }
    const radiusKm = Math.min(Math.max(Number(sp.get('radiusKm') || '1500'), 1), 10000);
    const nearest = findNearestCameras(catalog.cameras, lat, lon, limit, radiusKm);
    return NextResponse.json({
      totalMatched: nearest.length,
      results: nearest,
    });
  }

  const filters: FilterState = {
    query: sp.get('q') || '',
    countryCode: sp.get('country') || 'all',
    city: sp.get('city') || 'all',
    category: (sp.get('category') as CameraCategory) || 'all',
    playbackType: (sp.get('format') as PlaybackType) || 'all',
    providerId: sp.get('provider') || 'all',
    onlyPlayable: sp.get('onlyPlayable') === 'true',
  };

  const matched = filterCameras(catalog.cameras, filters, providersById);

  return NextResponse.json({
    totalMatched: matched.length,
    limit,
    cameras: matched.slice(0, limit),
  });
}
