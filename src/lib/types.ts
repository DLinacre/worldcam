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

export type Continent =
  | 'North America'
  | 'South America'
  | 'Europe'
  | 'Asia'
  | 'Africa'
  | 'Oceania'
  | 'Antarctica';

export type UkNation = 'England' | 'Scotland' | 'Wales' | 'Northern Ireland';

export type RegionPreset =
  | 'barnsley'
  | 'south_yorkshire'
  | 'yorkshire'
  | 'england'
  | 'uk'
  | 'world';

export type VerificationMethodType =
  | 'browser_img'
  | 'browser_video'
  | 'browser_hls'
  | 'browser_mjpeg'
  | 'browser_embed'
  | 'youtube_iframe_api'
  | 'youtube_oembed'
  | 'dynamic_api'
  | 'not_applicable';

export type VerificationLevel =
  | 'continuous_live_verified'
  | 'playback_verified'
  | 'player_loaded'
  | 'embed_permitted'
  | 'thumbnail_verified'
  | 'metadata_verified'
  | 'unverified';

export interface VerificationBreakdown {
  continuousLiveVerified: number;
  playbackVerified: number;
  playerLoadedOnly: number;
  embedPermittedOnly: number;
  thumbnailVerifiedOnly: number;
  metadataVerifiedOnly: number;
  unverified: number;
}

export type StreamDeliveryFilter = 'all' | 'live_video' | 'refreshing_clip' | 'snapshot';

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
  region?: string;
  ukNation?: UkNation;
  ukRegion?: string;
  ukSubRegion?: string;
  continent?: Continent;
  lat: number;
  lon: number;
  category: CameraCategory;
  providerId: string;
  sourceUrl: string;
  playbackUrl: string | null;
  playbackType: PlaybackType;
  fallbackUrl?: string | null;
  previewUrl?: string | null;
  refreshSeconds?: number | null;
  dynamicResolver?: 'singapore-lta' | null;
  dynamicKey?: string | null;
  status: AvailabilityStatus;
  verifiedAt: string;
  lastReviewedAt?: string;
  lastVerifiedAt?: string;
  lastSuccessAt?: string | null;
  browserVerified?: boolean;
  verificationMethod?: VerificationMethodType;
  verificationLevel?: VerificationLevel;
  sourceFingerprint?: string;
  verificationError?: string | null;
  nextCheckAfter?: string;
  featured?: boolean;
  note?: string | null;
  tags?: string[];
}

export interface UpstreamArchiveProvenance {
  id: string;
  repo: string;
  commitSha: string;
  sha256: string;
  license: string;
}

export interface UkRegionBreakdown {
  name: string;
  total: number;
  playable: number;
  liveVideo: number;
  embedPermitted?: number;
  refreshingClip: number;
  snapshot: number;
  externalOnly: number;
  unavailable: number;
}

export interface UkProximityBucket {
  radiusKm: number;
  total: number;
  playable: number;
  liveVideo: number;
  embedPermitted?: number;
  snapshot: number;
  externalOnly: number;
}

export interface UkCoverageSummary {
  barnsleyCenter: { name: string; lat: number; lon: number };
  totalUkRegistered: number;
  totalUkPlayable: number;
  totalUkLiveVideo: number;
  totalUkEmbedPermitted?: number;
  totalUkRefreshingClips: number;
  totalUkSnapshots: number;
  totalUkExternalOnly: number;
  totalUkUnavailable: number;
  nearestPlayableToBarnsleyKm: number | null;
  nearestPlayableToBarnsleyName: string | null;
  proximityFromBarnsley: UkProximityBucket[];
  nations: UkRegionBreakdown[];
  englishRegions: UkRegionBreakdown[];
  yorkshireSubRegions: UkRegionBreakdown[];
}

export interface CatalogPayload {
  generatedAt: string;
  version: string;
  provenance?: {
    schemaVersion: string;
    upstreamArchives: UpstreamArchiveProvenance[];
  };
  summary: CoverageSummary;
  cameras: CameraRecord[];
}

export interface CoverageSummary {
  totalRegisteredCameras: number;
  totalInPagePlayable: number;
  verifiedPlayableFeeds: number;
  dynamicLiveFeeds: number;
  liveVideoCameras: number;
  embedPermittedCameras?: number;
  refreshingClipCameras: number;
  autoRefreshingClipCameras?: number;
  loopingClipCameras?: number;
  periodicSnapshotCameras: number;
  staticSnapshotCameras: number;
  dynamicSnapshotCameras: number;
  externalLinkOnlyCameras: number;
  knownUnavailableCameras: number;
  verificationBreakdown?: VerificationBreakdown;
  supportedCountriesCount: number;
  supportedContinentsCount: number;
  verifiedProvidersCount: number;
  playbackTypeCounts: Record<PlaybackType, number>;
  categoryCounts: Record<CameraCategory, number>;
  continents: Array<{
    continent: Continent;
    count: number;
    playableCount: number;
  }>;
  countries: Array<{
    code: string;
    name: string;
    count: number;
    playableCount: number;
    liveVideoCount: number;
    refreshingClipCount?: number;
    snapshotCount: number;
  }>;
  ukCoverage?: UkCoverageSummary;
}

export type ActiveViewMode = 'globe' | 'list' | 'wall';

export interface FilterState {
  query: string;
  continent?: Continent | 'all';
  countryCode: string;
  ukNation?: UkNation | 'all';
  ukRegion?: string;
  ukSubRegion?: string;
  city: string;
  category: CameraCategory | 'all';
  playbackType: PlaybackType | 'all';
  deliveryMode?: StreamDeliveryFilter;
  providerId: string;
  onlyPlayable: boolean;
  nearbyLat?: number | null;
  nearbyLon?: number | null;
  nearbyLabel?: string | null;
  radiusKm?: number | null;
  sortByNearest?: boolean;
}
