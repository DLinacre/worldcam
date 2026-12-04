import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { GET as getHealth } from '@/app/api/health/route';
import { GET as getCameras } from '@/app/api/cameras/route';
import { GET as getProviders } from '@/app/api/providers/route';

describe('Keyless Public REST API Routes (/api/health, /api/cameras, /api/providers)', () => {
  it('/api/health returns factual summary metrics including refreshingClipCameras and ukCoverage', async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('public');

    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.version).toBe('2.2.0');
    expect(body.requiresApiKey).toBe(false);
    expect(body.freeForever).toBeUndefined();
    expect(body.summary.totalInPagePlayable).toBe(
      body.summary.liveVideoCameras +
        (body.summary.embedPermittedCameras ?? 0) +
        body.summary.refreshingClipCameras +
        body.summary.periodicSnapshotCameras
    );
    expect(
      (body.summary.autoRefreshingClipCameras ?? 0) +
        (body.summary.loopingClipCameras ?? 0)
    ).toBe(body.summary.refreshingClipCameras);
    expect(body.summary.verificationBreakdown).toBeTruthy();
    expect(body.summary.ukCoverage).toBeTruthy();
    expect(body.summary.ukCoverage.nations).toHaveLength(4);
    expect(body.summary.ukCoverage.englishRegions).toHaveLength(9);
  });

  it('/api/cameras enforces strict parameter validation (400 on invalid limit, offset, category, delivery, ukNation, or coordinates)', async () => {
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

    const badNation = await getCameras(
      new NextRequest('http://localhost/api/cameras?ukNation=Atlantis')
    );
    expect(badNation.status).toBe(400);

    const badLat = await getCameras(
      new NextRequest('http://localhost/api/cameras?lat=120&lon=10')
    );
    expect(badLat.status).toBe(400);
  });

  it('/api/cameras supports UK regional filters, refreshing_clip delivery, and Barnsley proximity search', async () => {
    const yorksRes = await getCameras(
      new NextRequest(
        'http://localhost/api/cameras?country=GB&ukRegion=Yorkshire+and+the+Humber&onlyPlayable=true&limit=50'
      )
    );
    expect(yorksRes.status).toBe(200);
    const yorksBody = await yorksRes.json();
    expect(yorksBody.totalMatched).toBeGreaterThanOrEqual(35);

    const clipRes = await getCameras(
      new NextRequest('http://localhost/api/cameras?delivery=refreshing_clip&limit=5')
    );
    expect(clipRes.status).toBe(200);
    const clipBody = await clipRes.json();
    expect(clipBody.cameras).toHaveLength(5);
    expect(clipBody.cameras[0].playbackType).toBe('mp4');

    const barnsleyRes = await getCameras(
      new NextRequest(
        'http://localhost/api/cameras?lat=53.5526&lon=-1.4797&radiusKm=50&onlyPlayable=true&limit=20'
      )
    );
    expect(barnsleyRes.status).toBe(200);
    const barnsleyBody = await barnsleyRes.json();
    expect(barnsleyBody.totalMatched).toBeGreaterThanOrEqual(8);
    expect(barnsleyBody.results[0].distanceKm).toBeLessThan(20);
  });

  it('/api/cameras supports pagination and ETag 304 caching', async () => {
    const req1 = new NextRequest(
      'http://localhost/api/cameras?delivery=live_video&limit=10&offset=0'
    );
    const res1 = await getCameras(req1);
    expect(res1.status).toBe(200);
    const etag = res1.headers.get('etag');
    expect(etag).toBeTruthy();

    const req304 = new NextRequest(
      'http://localhost/api/cameras?delivery=live_video&limit=10&offset=0',
      { headers: { 'if-none-match': etag! } }
    );
    const res304 = await getCameras(req304);
    expect(res304.status).toBe(304);
  });

  it('/api/providers returns all 54 audited providers with camera counts', async () => {
    const res = await getProviders(new NextRequest('http://localhost/api/providers'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.totalProviders).toBeGreaterThanOrEqual(54);
    expect(body.providers[0]).toHaveProperty('registeredCameraCount');
    expect(body.providers[0]).toHaveProperty('playableCameraCount');
  });
});
