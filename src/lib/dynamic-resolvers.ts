export interface SingaporeResolvedCamera {
  cameraId: string;
  imageUrl: string;
  timestamp: string;
  lat: number;
  lon: number;
}

let cachedBatch: { fetchedAt: number; items: Map<string, SingaporeResolvedCamera> } | null = null;
const CACHE_TTL_MS = 45_000;

/**
 * Resolves live 1920x1080 camera URLs directly in the user's browser from Singapore's
 * official keyless Open Data API (https://api.data.gov.sg/v1/transport/traffic-images).
 * No server proxy, no API key, and respects upstream caching.
 */
export async function resolveSingaporeLtaCamera(
  cameraId: string,
  forceRefresh = false,
  signal?: AbortSignal
): Promise<SingaporeResolvedCamera | null> {
  const now = Date.now();
  if (!forceRefresh && cachedBatch && now - cachedBatch.fetchedAt < CACHE_TTL_MS) {
    return cachedBatch.items.get(cameraId) ?? null;
  }

  const res = await fetch('https://api.data.gov.sg/v1/transport/traffic-images', {
    signal,
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`data.gov.sg returned HTTP ${res.status}`);
  }

  const payload = await res.json();
  const rawList = payload?.items?.[0]?.cameras ?? [];
  const map = new Map<string, SingaporeResolvedCamera>();
  for (const item of rawList) {
    if (!item?.camera_id || !item?.image) continue;
    map.set(String(item.camera_id), {
      cameraId: String(item.camera_id),
      imageUrl: String(item.image),
      timestamp: String(item.timestamp || new Date().toISOString()),
      lat: Number(item.location?.latitude ?? 1.3521),
      lon: Number(item.location?.longitude ?? 103.8198),
    });
  }

  cachedBatch = { fetchedAt: Date.now(), items: map };
  return map.get(cameraId) ?? null;
}

export function appendCacheBuster(url: string, nonce: number): string {
  if (!nonce) return url;
  try {
    const u = new URL(url);
    u.searchParams.set('_wc_t', String(nonce));
    return u.toString();
  } catch {
    return url;
  }
}
