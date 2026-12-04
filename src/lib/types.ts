export type PlaybackType = 'hls' | 'mjpeg' | 'mp4' | 'image' | 'embed' | 'external';

export type CameraCategory =
  | 'traffic'
  | 'weather'
  | 'scenic'
  | 'volcano'
  | 'observatory'
  | 'water'
  | 'wildlife'
  | 'city';

export type AvailabilityStatus = 'verified' | 'dynamic' | 'external_only' | 'unavailable';

export interface CameraProvider {
  id: string;
  name: string;
  operator: string;
  country: string;
  countryCode: string;
  website: string;
  termsUrl: string;
  license: string;
  attribution: string;
  embedPermitted: boolean;
  playbackTypes: PlaybackType[];
  requiresApiKey: false;
  requiresRegistration: false;
  corsNote: string;
  verificationMethod: string;
  lastVerifiedAt: string;
}

export interface CameraRecord {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  city: string;
  lat: number;
  lon: number;
  category: CameraCategory;
  providerId: string;
  sourceUrl: string;
  playbackUrl: string | null;
  playbackType: PlaybackType;
  fallbackUrl?: string | null;
  refreshSeconds?: number | null;
  dynamicResolver?: 'singapore-lta' | null;
  dynamicKey?: string | null;
  status: AvailabilityStatus;
  verifiedAt: string;
  featured?: boolean;
  note?: string | null;
}

export interface CatalogPayload {
  generatedAt: string;
  version: string;
  summary: CoverageSummary;
  cameras: CameraRecord[];
}

export interface CoverageSummary {
  totalRegisteredCameras: number;
  verifiedPlayableFeeds: number;
  dynamicLiveFeeds: number;
  externalLinkOnlyCameras: number;
  knownUnavailableCameras: number;
  supportedCountriesCount: number;
  verifiedProvidersCount: number;
  playbackTypeCounts: Record<PlaybackType, number>;
  categoryCounts: Record<CameraCategory, number>;
  countries: Array<{
    code: string;
    name: string;
    count: number;
    playableCount: number;
  }>;
}

export type ActiveViewMode = 'globe' | 'list' | 'wall';

export interface FilterState {
  query: string;
  countryCode: string;
  city: string;
  category: CameraCategory | 'all';
  playbackType: PlaybackType | 'all';
  providerId: string;
  onlyPlayable: boolean;
}
