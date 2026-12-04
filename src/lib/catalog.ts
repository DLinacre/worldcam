import type {
  CameraCategory,
  CameraProvider,
  CameraRecord,
  FilterState,
  PlaybackType,
} from './types';

export const DEFAULT_FILTERS: FilterState = {
  query: '',
  countryCode: 'all',
  city: 'all',
  category: 'all',
  playbackType: 'all',
  providerId: 'all',
  onlyPlayable: false,
};

export const CATEGORY_LABELS: Record<CameraCategory, string> = {
  traffic: 'Traffic & Roads',
  city: 'Cities & Harbors',
  water: 'Rivers & Coasts',
  weather: 'Weather & Alpine',
  scenic: 'Parks & Landmarks',
  observatory: 'Observatories & Polar',
  volcano: 'Volcanoes',
  wildlife: 'Wildlife',
};

export const PLAYBACK_LABELS: Record<PlaybackType, string> = {
  hls: 'Live HLS Video',
  mp4: 'Live MP4 Loop',
  mjpeg: 'Live MJPEG Stream',
  image: 'Updating Snapshot',
  embed: 'Official Live Embed',
  external: 'Official Source Link',
};

export function isDirectlyPlayable(camera: CameraRecord): boolean {
  return (
    (camera.status === 'verified' || camera.status === 'dynamic') &&
    camera.playbackType !== 'external'
  );
}

export function filterCameras(
  cameras: CameraRecord[],
  filters: FilterState,
  providersById?: Map<string, CameraProvider>
): CameraRecord[] {
  const q = filters.query.trim().toLowerCase();

  return cameras.filter((cam) => {
    if (filters.onlyPlayable && !isDirectlyPlayable(cam)) {
      return false;
    }
    if (filters.countryCode !== 'all' && cam.countryCode !== filters.countryCode) {
      return false;
    }
    if (filters.city !== 'all' && cam.city.toLowerCase() !== filters.city.toLowerCase()) {
      return false;
    }
    if (filters.category !== 'all' && cam.category !== filters.category) {
      return false;
    }
    if (filters.playbackType !== 'all' && cam.playbackType !== filters.playbackType) {
      return false;
    }
    if (filters.providerId !== 'all' && cam.providerId !== filters.providerId) {
      return false;
    }
    if (q.length > 0) {
      const providerName = providersById?.get(cam.providerId)?.name ?? '';
      const haystack = `${cam.name} ${cam.city} ${cam.country} ${cam.countryCode} ${cam.category} ${providerName}`.toLowerCase();
      // Support multi-word queries where every token must match
      const tokens = q.split(/\s+/).filter(Boolean);
      for (const token of tokens) {
        if (!haystack.includes(token)) return false;
      }
    }
    return true;
  });
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function findNearestCameras(
  cameras: CameraRecord[],
  lat: number,
  lon: number,
  limit = 12,
  maxRadiusKm = 2500
): Array<{ camera: CameraRecord; distanceKm: number }> {
  return cameras
    .map((camera) => ({
      camera,
      distanceKm: haversineKm(lat, lon, camera.lat, camera.lon),
    }))
    .filter((entry) => entry.distanceKm <= maxRadiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit);
}

export function getCitiesForCountry(cameras: CameraRecord[], countryCode: string): string[] {
  const counts = new Map<string, number>();
  for (const cam of cameras) {
    if (countryCode !== 'all' && cam.countryCode !== countryCode) continue;
    if (!cam.city?.trim()) continue;
    counts.set(cam.city, (counts.get(cam.city) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 120)
    .map(([city]) => city);
}

export function camerasToGeoJson(cameras: CameraRecord[]) {
  return {
    type: 'FeatureCollection' as const,
    features: cameras.map((cam) => ({
      type: 'Feature' as const,
      geometry: {
        type: 'Point' as const,
        coordinates: [cam.lon, cam.lat] as [number, number],
      },
      properties: {
        id: cam.id,
        name: cam.name,
        city: cam.city,
        country: cam.country,
        countryCode: cam.countryCode,
        category: cam.category,
        playbackType: cam.playbackType,
        status: cam.status,
        featured: cam.featured ? 1 : 0,
        playable: isDirectlyPlayable(cam) ? 1 : 0,
      },
    })),
  };
}

export function countryFlagEmoji(countryCode: string): string {
  if (!/^[A-Z]{2}$/.test(countryCode)) return '🌐';
  const codePoints = countryCode
    .toUpperCase()
    .split('')
    .map((char) => 127397 + char.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}
