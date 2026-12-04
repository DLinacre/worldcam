import { NextResponse } from 'next/server';
import { getServerCatalog, getServerProviders } from '@/lib/server-catalog';

export async function GET() {
  const providers = getServerProviders();
  const catalog = getServerCatalog();

  const counts = new Map<string, number>();
  for (const cam of catalog.cameras) {
    counts.set(cam.providerId, (counts.get(cam.providerId) || 0) + 1);
  }

  return NextResponse.json({
    totalProviders: providers.length,
    providers: providers.map((p) => ({
      ...p,
      registeredCameraCount: counts.get(p.id) || 0,
    })),
  });
}
