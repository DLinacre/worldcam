import { NextRequest, NextResponse } from 'next/server';
import { isDirectlyPlayable } from '@/lib/catalog';
import { getServerCatalog, getServerProviders } from '@/lib/server-catalog';

export async function GET(request: NextRequest) {
  const providers = getServerProviders();
  const catalog = getServerCatalog();

  const etag = `W/"wc-prov-${catalog.version}-${catalog.generatedAt}-${providers.length}"`;
  if (request.headers.get('if-none-match') === etag) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: etag,
        'Cache-Control': 'public, max-age=120, stale-while-revalidate=600',
      },
    });
  }

  const counts = new Map<string, { total: number; playable: number }>();
  for (const cam of catalog.cameras) {
    const cur = counts.get(cam.providerId) || { total: 0, playable: 0 };
    cur.total++;
    if (isDirectlyPlayable(cam)) cur.playable++;
    counts.set(cam.providerId, cur);
  }

  return NextResponse.json(
    {
      totalProviders: providers.length,
      providers: providers.map((p) => ({
        ...p,
        registeredCameraCount: counts.get(p.id)?.total || 0,
        playableCameraCount: counts.get(p.id)?.playable || 0,
      })),
    },
    {
      headers: {
        ETag: etag,
        'Cache-Control': 'public, max-age=120, stale-while-revalidate=600',
      },
    }
  );
}
