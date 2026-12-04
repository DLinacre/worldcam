import type {
  CameraCategory,
  CameraProvider,
  CameraRecord,
  Continent,
  FilterState,
  PlaybackType,
  RegionPreset,
  VerificationLevel,
} from './types';

export const BARNSLEY_CENTER = {
  name: 'Barnsley',
  fullLabel: 'Barnsley, South Yorkshire',
  lat: 53.5526,
  lon: -1.4797,
} as const;

export const RADIUS_OPTIONS_KM = [10, 25, 50, 100, 200] as const;

export const DEFAULT_FILTERS: FilterState = {
  query: '',
  continent: 'all',
  countryCode: 'all',
  ukNation: 'all',
  ukRegion: 'all',
  ukSubRegion: 'all',
  city: 'all',
  category: 'all',
  playbackType: 'all',
  deliveryMode: 'all',
  providerId: 'all',
  onlyPlayable: false,
  nearbyLat: BARNSLEY_CENTER.lat,
  nearbyLon: BARNSLEY_CENTER.lon,
  nearbyLabel: BARNSLEY_CENTER.name,
  radiusKm: null,
  sortByNearest: false,
};

export const CONTINENTS_ORDER: Continent[] = [
  'Europe',
  'North America',
  'Asia',
  'Oceania',
  'South America',
  'Africa',
  'Antarctica',
];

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
  mp4: 'Refreshing Video Clip',
  mjpeg: 'Live MJPEG Stream',
  image: 'Periodic Snapshot',
  embed: 'Official Live Stream',
  external: 'Official External Link',
};

export const VERIFICATION_LEVEL_LABELS: Record<VerificationLevel, string> = {
  continuous_live_verified: 'Continuous Live Verified',
  playback_verified: 'Playback Verified',
  player_loaded: 'Player Loaded',
  embed_permitted: 'Embed Permitted',
  thumbnail_verified: 'Thumbnail Verified',
  metadata_verified: 'Metadata Verified',
  unverified: 'Unverified',
};

export function getEffectiveVerificationLevel(camera: CameraRecord): VerificationLevel {
  if (camera.verificationLevel) return camera.verificationLevel;
  if (camera.status === 'unavailable') return 'unverified';
  if (camera.status === 'external_only' || camera.playbackType === 'external') {
    return 'metadata_verified';
  }
  if (camera.status === 'dynamic') return 'playback_verified';
  if (camera.playbackType === 'image') return 'playback_verified';
  if (camera.playbackType === 'mp4') return 'playback_verified';
  if (camera.playbackType === 'hls' || camera.playbackType === 'mjpeg') {
    return camera.browserVerified === false ? 'metadata_verified' : 'continuous_live_verified';
  }
  if (camera.playbackType === 'embed') {
    if (camera.verificationMethod === 'youtube_iframe_api') {
      return 'continuous_live_verified';
    }
    if (camera.verificationMethod === 'youtube_oembed') {
      return 'thumbnail_verified';
    }
    if (camera.verificationMethod === 'browser_embed') {
      return 'player_loaded';
    }
    return 'embed_permitted';
  }
  return 'metadata_verified';
}

export type DeliveryBadgeKind =
  | 'live_video'
  | 'refreshing_clip'
  | 'snapshot'
  | 'external'
  | 'offline';

export function isDirectlyPlayable(camera: CameraRecord): boolean {
  return (
    (camera.status === 'verified' || camera.status === 'dynamic') &&
    camera.playbackType !== 'external'
  );
}

export function isLiveVideoPlayback(playbackType: PlaybackType): boolean {
  return (
    playbackType === 'hls' ||
    playbackType === 'mjpeg' ||
    playbackType === 'embed'
  );
}

export function isRefreshingClipPlayback(playbackType: PlaybackType): boolean {
  return playbackType === 'mp4';
}

export function hasAutoRefreshInterval(camera: Pick<CameraRecord, 'refreshSeconds'>): boolean {
  return typeof camera.refreshSeconds === 'number' && Number.isFinite(camera.refreshSeconds) && camera.refreshSeconds > 0;
}

export function isContinuousLiveCamera(camera: CameraRecord): boolean {
  if (!isDirectlyPlayable(camera)) return false;
  if (!isLiveVideoPlayback(camera.playbackType)) return false;
  if (
    camera.verificationLevel !== undefined &&
    camera.verificationLevel !== 'continuous_live_verified'
  ) {
    return false;
  }
  return true;
}

export function getDeliveryBadge(
  camera: CameraRecord,
  options?: { refreshDegraded?: boolean }
): {
  label: string;
  shortLabel: string;
  badgeKind: DeliveryBadgeKind;
  isLiveVideo: boolean;
} {
  if (!isDirectlyPlayable(camera)) {
    return camera.status === 'external_only' || camera.playbackType === 'external'
      ? {
          label: 'Official External Link',
          shortLabel: 'OFFICIAL EXTERNAL LINK',
          badgeKind: 'external',
          isLiveVideo: false,
        }
      : {
          label: 'Temporarily Offline',
          shortLabel: 'OFFLINE',
          badgeKind: 'offline',
          isLiveVideo: false,
        };
  }
  if (isRefreshingClipPlayback(camera.playbackType)) {
    const canRefresh = hasAutoRefreshInterval(camera) && !options?.refreshDegraded;
    if (!canRefresh) {
      return {
        label: 'Looping Video Clip',
        shortLabel: 'LOOPING VIDEO CLIP',
        badgeKind: 'refreshing_clip',
        isLiveVideo: false,
      };
    }
    const sec = camera.refreshSeconds!;
    const cadence = sec >= 120 ? ` · ${Math.round(sec / 60)}m` : ` · ${sec}s`;
    return {
      label: `Refreshing Video Clip${cadence}`,
      shortLabel: 'REFRESHING VIDEO CLIP',
      badgeKind: 'refreshing_clip',
      isLiveVideo: false,
    };
  }
  if (isLiveVideoPlayback(camera.playbackType)) {
    if (!isContinuousLiveCamera(camera)) {
      const effLevel = getEffectiveVerificationLevel(camera);
      if (effLevel === 'playback_verified') {
        return {
          label: 'Looping Video Clip',
          shortLabel: 'LOOPING VIDEO CLIP',
          badgeKind: 'refreshing_clip',
          isLiveVideo: false,
        };
      }
      if (effLevel === 'embed_permitted' || effLevel === 'player_loaded') {
        return {
          label: 'Embedded Player (Unverified Live)',
          shortLabel: 'UNVERIFIED',
          badgeKind: 'external',
          isLiveVideo: false,
        };
      }
      return {
        label: 'Unverified Stream',
        shortLabel: 'UNVERIFIED',
        badgeKind: 'external',
        isLiveVideo: false,
      };
    }
    return {
      label: PLAYBACK_LABELS[camera.playbackType],
      shortLabel: 'LIVE VIDEO',
      badgeKind: 'live_video',
      isLiveVideo: true,
    };
  }
  const cadence = camera.refreshSeconds
    ? camera.refreshSeconds >= 120
      ? `${Math.round(camera.refreshSeconds / 60)}m`
      : `${camera.refreshSeconds}s`
    : 'Auto';
  return {
    label: `Periodic Snapshot (${cadence})`,
    shortLabel: 'PERIODIC SNAPSHOT',
    badgeKind: 'snapshot',
    isLiveVideo: false,
  };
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

export function formatDistanceKm(km: number): string {
  if (km < 1) return `${Math.max(100, Math.round(km * 1000))} m`;
  if (km < 100) return `${km.toFixed(1)} km`;
  return `${Math.round(km).toLocaleString()} km`;
}

export function filterCameras(
  cameras: CameraRecord[],
  filters: FilterState,
  providersById?: Map<string, CameraProvider>
): CameraRecord[] {
  const q = filters.query.trim().toLowerCase();
  const hasOrigin =
    typeof filters.nearbyLat === 'number' &&
    Number.isFinite(filters.nearbyLat) &&
    typeof filters.nearbyLon === 'number' &&
    Number.isFinite(filters.nearbyLon);
  const activeRadius =
    hasOrigin && typeof filters.radiusKm === 'number' && filters.radiusKm > 0
      ? filters.radiusKm
      : null;

  const matched = cameras.filter((cam) => {
    if (filters.onlyPlayable && !isDirectlyPlayable(cam)) {
      return false;
    }
    if (
      filters.continent &&
      filters.continent !== 'all' &&
      cam.continent &&
      cam.continent !== filters.continent
    ) {
      return false;
    }
    if (filters.countryCode !== 'all' && cam.countryCode !== filters.countryCode) {
      return false;
    }
    if (
      filters.ukNation &&
      filters.ukNation !== 'all' &&
      cam.ukNation !== filters.ukNation
    ) {
      return false;
    }
    if (
      filters.ukRegion &&
      filters.ukRegion !== 'all' &&
      cam.ukRegion !== filters.ukRegion
    ) {
      return false;
    }
    if (
      filters.ukSubRegion &&
      filters.ukSubRegion !== 'all' &&
      cam.ukSubRegion !== filters.ukSubRegion
    ) {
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
    if (filters.deliveryMode === 'live_video') {
      if (!isContinuousLiveCamera(cam)) return false;
    } else if (filters.deliveryMode === 'refreshing_clip') {
      if (
        !isDirectlyPlayable(cam) ||
        !(
          isRefreshingClipPlayback(cam.playbackType) ||
          (isLiveVideoPlayback(cam.playbackType) &&
            cam.verificationLevel === 'playback_verified')
        )
      ) {
        return false;
      }
    } else if (filters.deliveryMode === 'snapshot') {
      if (!isDirectlyPlayable(cam) || cam.playbackType !== 'image') return false;
    }
    if (filters.providerId !== 'all' && cam.providerId !== filters.providerId) {
      return false;
    }
    if (activeRadius !== null) {
      const d = haversineKm(filters.nearbyLat!, filters.nearbyLon!, cam.lat, cam.lon);
      if (d > activeRadius) return false;
    }
    if (q.length > 0) {
      const providerName = providersById?.get(cam.providerId)?.name ?? '';
      const tags = cam.tags?.join(' ') ?? '';
      const haystack = `${cam.name} ${cam.city} ${cam.region ?? ''} ${cam.ukNation ?? ''} ${cam.ukRegion ?? ''} ${cam.ukSubRegion ?? ''} ${cam.country} ${cam.countryCode} ${cam.continent ?? ''} ${cam.category} ${providerName} ${tags}`.toLowerCase();
      const tokens = q.split(/\s+/).filter(Boolean);
      for (const token of tokens) {
        if (!haystack.includes(token)) return false;
      }
    }
    return true;
  });

  if ((filters.sortByNearest || activeRadius !== null) && hasOrigin) {
    const oLat = filters.nearbyLat!;
    const oLon = filters.nearbyLon!;
    matched.sort(
      (a, b) =>
        haversineKm(oLat, oLon, a.lat, a.lon) - haversineKm(oLat, oLon, b.lat, b.lon)
    );
  }

  return matched;
}

export function buildPresetState(
  preset: RegionPreset,
  origin: { lat: number; lon: number; label: string } = {
    lat: BARNSLEY_CENTER.lat,
    lon: BARNSLEY_CENTER.lon,
    label: BARNSLEY_CENTER.name,
  }
): {
  filters: FilterState;
  flyTo: { lat: number; lon: number; zoom: number };
} {
  const base: FilterState = {
    ...DEFAULT_FILTERS,
    nearbyLat: origin.lat,
    nearbyLon: origin.lon,
    nearbyLabel: origin.label,
  };

  switch (preset) {
    case 'barnsley':
      return {
        filters: {
          ...base,
          countryCode: 'GB',
          nearbyLat: BARNSLEY_CENTER.lat,
          nearbyLon: BARNSLEY_CENTER.lon,
          nearbyLabel: BARNSLEY_CENTER.name,
          radiusKm: 50,
          sortByNearest: true,
        },
        flyTo: { lat: BARNSLEY_CENTER.lat, lon: BARNSLEY_CENTER.lon, zoom: 10.2 },
      };
    case 'south_yorkshire':
      return {
        filters: {
          ...base,
          countryCode: 'GB',
          ukNation: 'England',
          ukRegion: 'Yorkshire and the Humber',
          ukSubRegion: 'South Yorkshire',
          sortByNearest: true,
        },
        flyTo: { lat: 53.495, lon: -1.42, zoom: 9.5 },
      };
    case 'yorkshire':
      return {
        filters: {
          ...base,
          countryCode: 'GB',
          ukNation: 'England',
          ukRegion: 'Yorkshire and the Humber',
          sortByNearest: true,
        },
        flyTo: { lat: 53.96, lon: -1.35, zoom: 7.8 },
      };
    case 'england':
      return {
        filters: {
          ...base,
          countryCode: 'GB',
          ukNation: 'England',
          sortByNearest: true,
        },
        flyTo: { lat: 52.85, lon: -1.48, zoom: 6.0 },
      };
    case 'uk':
      return {
        filters: {
          ...base,
          countryCode: 'GB',
          sortByNearest: true,
        },
        flyTo: { lat: 54.25, lon: -2.5, zoom: 5.3 },
      };
    case 'world':
    default:
      return {
        filters: {
          ...base,
          radiusKm: null,
          sortByNearest: false,
        },
        flyTo: { lat: 24, lon: 12, zoom: 1.85 },
      };
  }
}

export function detectActivePreset(filters: FilterState): RegionPreset | null {
  if (
    filters.countryCode === 'GB' &&
    filters.radiusKm === 50 &&
    filters.nearbyLat === BARNSLEY_CENTER.lat &&
    filters.ukRegion === 'all' &&
    filters.ukSubRegion === 'all' &&
    filters.query === ''
  ) {
    return 'barnsley';
  }
  if (filters.countryCode === 'GB' && filters.ukSubRegion === 'South Yorkshire') {
    return 'south_yorkshire';
  }
  if (
    filters.countryCode === 'GB' &&
    filters.ukRegion === 'Yorkshire and the Humber' &&
    (!filters.ukSubRegion || filters.ukSubRegion === 'all')
  ) {
    return 'yorkshire';
  }
  if (
    filters.countryCode === 'GB' &&
    filters.ukNation === 'England' &&
    (!filters.ukRegion || filters.ukRegion === 'all') &&
    !filters.radiusKm
  ) {
    return 'england';
  }
  if (
    filters.countryCode === 'GB' &&
    (!filters.ukNation || filters.ukNation === 'all') &&
    !filters.radiusKm
  ) {
    return 'uk';
  }
  if (
    filters.countryCode === 'all' &&
    (!filters.continent || filters.continent === 'all') &&
    !filters.radiusKm &&
    filters.query === ''
  ) {
    return 'world';
  }
  return null;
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
    .slice(0, 150)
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
