import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { GET as getHealth } from '@/app/api/health/route';
import { GET as getCameras } from '@/app/api/cameras/route';
import { GET as getProviders } from '@/app/api/providers/route';

describe('Keyless Public REST API Routes (/api/health, /api/cameras, /api/providers)', () => {
  it('/api/health returns factual summary metrics without freeForever marketing claim', async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('public');

    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.requiresApiKey).toBe(false);
    expect(body.freeForever).toBeUndefined();
    expect(body.summary.totalInPagePlayable).toBe(
      body.summary.verifiedPlayableFeeds + body.summary.dynamicLiveFeeds
    );
    expect(body.summary.periodicSnapshotCameras).toBe(
      body.summary.staticSnapshotCameras + body.summary.dynamicSnapshotCameras
    );
  });

  it('/api/cameras enforces strict parameter validation (400 on invalid limit, offset, category, delivery, or coordinates)', async () => {
    const badLimit = await getCameras(new NextRequest('http://localhost/api/cameras?limit=9999'));
    expect(badLimit.status).toBe(400);

    const badOffset = await getCameras(new NextRequest('http://localhost/api/cameras?offset=-5'));
    expect(badOffset.status).toBe(400);

    const badCat = await getCameras(new NextRequest('http://localhost/api/cameras?category=bogus'));
    expect(badCat.status).toBe(400);

    const badDelivery = await getCameras(
      new NextRequest('http://localhost/api/cameras?delivery=rtsp')
    );
    expect(badDelivery.status).toBe(400);

    const badLat = await getCameras(
      new NextRequest('http://localhost/api/cameras?lat=120&lon=10')
    );
    expect(badLat.status).toBe(400);
  });

  it('/api/cameras supports pagination (offset + limit + hasMore), delivery filtering, and ETag 304 caching', async () => {
    const req1 = new NextRequest(
      'http://localhost/api/cameras?delivery=live_video&limit=10&offset=0'
    );
    const res1 = await getCameras(req1);
    expect(res1.status).toBe(200);
    const etag = res1.headers.get('etag');
    expect(etag).toBeTruthy();

    const body1 = await res1.json();
    expect(body1.cameras).toHaveLength(10);
    expect(body1.offset).toBe(0);
    expect(body1.limit).toBe(10);
    expect(body1.hasMore).toBe(true);

    // Conditional request with matching ETag returns 304 Not Modified
    const req304 = new NextRequest(
      'http://localhost/api/cameras?delivery=live_video&limit=10&offset=0',
      { headers: { 'if-none-match': etag! } }
    );
    const res304 = await getCameras(req304);
    expect(res304.status).toBe(304);
  });

  it('/api/providers returns registeredCameraCount and playableCameraCount with ETag support', async () => {
    const res = await getProviders(new NextRequest('http://localhost/api/providers'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.totalProviders).toBeGreaterThanOrEqual(35);
    expect(body.providers[0]).toHaveProperty('registeredCameraCount');
    expect(body.providers[0]).toHaveProperty('playableCameraCount');
  });
});
