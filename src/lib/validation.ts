import type {
  AvailabilityStatus,
  CameraCategory,
  CameraProvider,
  CameraRecord,
  CatalogPayload,
  PlaybackType,
  VerificationLevel,
  VerificationMethodType,
} from './types';

const VALID_PLAYBACK_TYPES = new Set<PlaybackType>([
  'hls',
  'mjpeg',
  'mp4',
  'image',
  'embed',
  'external',
]);

const VALID_CATEGORIES = new Set<CameraCategory>([
  'traffic',
  'weather',
  'scenic',
  'volcano',
  'observatory',
  'water',
  'wildlife',
  'city',
]);

const VALID_STATUSES = new Set<AvailabilityStatus>([
  'verified',
  'dynamic',
  'external_only',
  'unavailable',
]);

const VALID_VERIFICATION_METHODS = new Set<VerificationMethodType>([
  'browser_img',
  'browser_video',
  'browser_hls',
  'browser_mjpeg',
  'browser_embed',
  'youtube_iframe_api',
  'youtube_oembed',
  'dynamic_api',
  'not_applicable',
]);

const VALID_VERIFICATION_LEVELS = new Set<VerificationLevel>([
  'continuous_live_verified',
  'playback_verified',
  'player_loaded',
  'embed_permitted',
  'thumbnail_verified',
  'metadata_verified',
  'unverified',
]);

const FORBIDDEN_QUERY_KEY_PATTERNS = [
  /(?:^|[?&])(token|auth|sig|signature|apikey|api_key|key|jwt|session|password|secret)=/i,
  /(?:^|[?&])X-Amz-(Signature|Credential|Security-Token)=/i,
];

const FORBIDDEN_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^0\.0\.0\.0$/,
  /^10\./,
  /^192\.168\./,
  /^example\.(com|org|net)$/i,
  /placeholder/i,
  /mock/i,
];

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function isSafePublicUrl(
  rawUrl: string,
  options: { requireHttps?: boolean } = { requireHttps: true }
): ValidationResult {
  const errors: string[] = [];
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { valid: false, errors: [`Invalid URL: ${rawUrl}`] };
  }

  if (options.requireHttps !== false && parsed.protocol !== 'https:') {
    errors.push(`URL must use https:// protocol: ${rawUrl}`);
  } else if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    errors.push(`Unsupported URL protocol (${parsed.protocol}): ${rawUrl}`);
  }

  if (parsed.username || parsed.password) {
    errors.push(`Embedded URL credentials are prohibited: ${rawUrl}`);
  }

  for (const hostRe of FORBIDDEN_HOST_PATTERNS) {
    if (hostRe.test(parsed.hostname)) {
      errors.push(`Forbidden placeholder/private hostname (${parsed.hostname}): ${rawUrl}`);
    }
  }

  for (const queryRe of FORBIDDEN_QUERY_KEY_PATTERNS) {
    if (queryRe.test(parsed.search)) {
      errors.push(`Session/authentication query parameters are prohibited: ${rawUrl}`);
    }
  }

  return { valid: errors.length === 0, errors };
}

export function validateProvider(provider: CameraProvider): ValidationResult {
  const errors: string[] = [];

  if (!provider.id || provider.id.trim().length < 2) {
    errors.push('Provider id is required');
  }
  if (!provider.name?.trim()) errors.push(`Provider ${provider.id}: missing name`);
  if (!provider.operator?.trim()) errors.push(`Provider ${provider.id}: missing operator`);
  if (!provider.license?.trim()) errors.push(`Provider ${provider.id}: missing license`);
  if (!provider.attribution?.trim()) errors.push(`Provider ${provider.id}: missing attribution`);
  if (provider.requiresApiKey !== false) {
    errors.push(`Provider ${provider.id}: mandatory API keys are prohibited`);
  }
  if (provider.requiresRegistration !== false) {
    errors.push(`Provider ${provider.id}: mandatory registration is prohibited`);
  }

  const webCheck = isSafePublicUrl(provider.website, { requireHttps: true });
  if (!webCheck.valid) errors.push(...webCheck.errors);

  const termsCheck = isSafePublicUrl(provider.termsUrl, { requireHttps: true });
  if (!termsCheck.valid) errors.push(...termsCheck.errors);

  return { valid: errors.length === 0, errors };
}

export function validateCameraRecord(
  camera: CameraRecord,
  providersById?: Map<string, CameraProvider>
): ValidationResult {
  const errors: string[] = [];

  if (!camera.id?.trim()) errors.push('Missing camera id');
  if (!camera.name?.trim()) errors.push(`Camera ${camera.id}: missing name`);
  if (!camera.country?.trim()) errors.push(`Camera ${camera.id}: missing country`);
  if (!/^[A-Z]{2}$/.test(camera.countryCode)) {
    errors.push(`Camera ${camera.id}: invalid ISO countryCode "${camera.countryCode}"`);
  }

  if (
    typeof camera.lat !== 'number' ||
    !Number.isFinite(camera.lat) ||
    camera.lat < -90 ||
    camera.lat > 90
  ) {
    errors.push(`Camera ${camera.id}: invalid latitude ${camera.lat}`);
  }

  if (
    typeof camera.lon !== 'number' ||
    !Number.isFinite(camera.lon) ||
    camera.lon < -180 ||
    camera.lon > 180
  ) {
    errors.push(`Camera ${camera.id}: invalid longitude ${camera.lon}`);
  }

  if (Math.abs(camera.lat) < 0.0001 && Math.abs(camera.lon) < 0.0001) {
    errors.push(`Camera ${camera.id}: suspicious Null Island (0, 0) coordinates`);
  }

  if (!VALID_CATEGORIES.has(camera.category)) {
    errors.push(`Camera ${camera.id}: invalid category "${camera.category}"`);
  }

  if (!VALID_PLAYBACK_TYPES.has(camera.playbackType)) {
    errors.push(`Camera ${camera.id}: invalid playbackType "${camera.playbackType}"`);
  }

  if (!VALID_STATUSES.has(camera.status)) {
    errors.push(`Camera ${camera.id}: invalid status "${camera.status}"`);
  }

  if (
    camera.verificationMethod !== undefined &&
    !VALID_VERIFICATION_METHODS.has(camera.verificationMethod)
  ) {
    errors.push(
      `Camera ${camera.id}: invalid verificationMethod "${camera.verificationMethod}"`
    );
  }

  if (
    camera.verificationLevel !== undefined &&
    !VALID_VERIFICATION_LEVELS.has(camera.verificationLevel)
  ) {
    errors.push(
      `Camera ${camera.id}: invalid verificationLevel "${camera.verificationLevel}"`
    );
  }

  // Never allow a camera to claim continuous_live_verified solely via youtube_oembed or thumbnail
  if (
    camera.verificationLevel === 'continuous_live_verified' &&
    camera.verificationMethod === 'youtube_oembed'
  ) {
    errors.push(
      `Camera ${camera.id}: cannot claim continuous_live_verified using youtube_oembed alone`
    );
  }

  // Never allow recorded/looping MP4 clips or still images to claim continuous_live_verified
  if (
    camera.verificationLevel === 'continuous_live_verified' &&
    (camera.playbackType === 'mp4' || camera.playbackType === 'image' || camera.playbackType === 'external')
  ) {
    errors.push(
      `Camera ${camera.id}: ${camera.playbackType} cannot claim continuous_live_verified`
    );
  }

  if (camera.status === 'external_only' && camera.browserVerified === true) {
    errors.push(`Camera ${camera.id}: external_only camera cannot claim browserVerified=true`);
  }

  if (camera.status === 'unavailable' && camera.browserVerified === true) {
    errors.push(`Camera ${camera.id}: unavailable camera cannot claim browserVerified=true`);
  }

  const sourceCheck = isSafePublicUrl(camera.sourceUrl, {
    requireHttps: camera.playbackType !== 'external',
  });
  if (!sourceCheck.valid) {
    errors.push(...sourceCheck.errors.map((e) => `Camera ${camera.id} sourceUrl: ${e}`));
  }

  if (camera.playbackType === 'external' || camera.status === 'unavailable') {
    if (camera.playbackUrl) {
      const extCheck = isSafePublicUrl(camera.playbackUrl, { requireHttps: false });
      if (!extCheck.valid) errors.push(...extCheck.errors);
    }
  } else if (camera.dynamicResolver) {
    if (!camera.dynamicKey) {
      errors.push(`Camera ${camera.id}: dynamicResolver requires dynamicKey`);
    }
  } else {
    if (!camera.playbackUrl) {
      errors.push(`Camera ${camera.id}: missing playbackUrl for ${camera.playbackType}`);
    } else {
      const pbCheck = isSafePublicUrl(camera.playbackUrl, { requireHttps: true });
      if (!pbCheck.valid) {
        errors.push(...pbCheck.errors.map((e) => `Camera ${camera.id} playbackUrl: ${e}`));
      }
    }
  }

  if (providersById) {
    const provider = providersById.get(camera.providerId);
    if (!provider) {
      errors.push(`Camera ${camera.id}: unknown providerId "${camera.providerId}"`);
    } else if (!provider.embedPermitted && camera.playbackType !== 'external') {
      errors.push(
        `Camera ${camera.id}: provider "${provider.id}" prohibits direct embedding; playbackType must be "external"`
      );
    }
  }

  return { valid: errors.length === 0, errors };
}

export function validateCatalogSummary(catalog: CatalogPayload): ValidationResult {
  const errors: string[] = [];
  const s = catalog.summary;

  if (s.totalRegisteredCameras !== catalog.cameras.length) {
    errors.push(
      `totalRegisteredCameras (${s.totalRegisteredCameras}) !== cameras.length (${catalog.cameras.length})`
    );
  }
  if (s.totalInPagePlayable !== s.verifiedPlayableFeeds + s.dynamicLiveFeeds) {
    errors.push(
      `totalInPagePlayable (${s.totalInPagePlayable}) !== verifiedPlayableFeeds + dynamicLiveFeeds`
    );
  }
  if (s.periodicSnapshotCameras !== s.staticSnapshotCameras + s.dynamicSnapshotCameras) {
    errors.push(
      `periodicSnapshotCameras (${s.periodicSnapshotCameras}) !== staticSnapshotCameras + dynamicSnapshotCameras`
    );
  }
  const refreshingClips = s.refreshingClipCameras ?? 0;
  const embedPermitted = s.embedPermittedCameras ?? 0;
  if (
    s.totalInPagePlayable !==
    s.liveVideoCameras + refreshingClips + s.periodicSnapshotCameras + embedPermitted
  ) {
    errors.push(
      `totalInPagePlayable (${s.totalInPagePlayable}) !== liveVideoCameras (${s.liveVideoCameras}) + refreshingClipCameras (${refreshingClips}) + periodicSnapshotCameras (${s.periodicSnapshotCameras}) + embedPermittedCameras (${embedPermitted})`
    );
  }
  if (s.ukCoverage) {
    const uk = s.ukCoverage;
    const ukEmbedPermitted = uk.totalUkEmbedPermitted ?? 0;
    if (
      uk.totalUkPlayable !==
      uk.totalUkLiveVideo +
        uk.totalUkRefreshingClips +
        uk.totalUkSnapshots +
        ukEmbedPermitted
    ) {
      errors.push(
        `ukCoverage.totalUkPlayable (${uk.totalUkPlayable}) !== totalUkLiveVideo + totalUkRefreshingClips + totalUkSnapshots + totalUkEmbedPermitted`
      );
    }
    if (
      uk.totalUkRegistered !==
      uk.totalUkPlayable + uk.totalUkExternalOnly + uk.totalUkUnavailable
    ) {
      errors.push(
        `ukCoverage.totalUkRegistered (${uk.totalUkRegistered}) !== totalUkPlayable + totalUkExternalOnly + totalUkUnavailable`
      );
    }
  }
  const sumStatuses =
    s.verifiedPlayableFeeds +
    s.dynamicLiveFeeds +
    s.externalLinkOnlyCameras +
    s.knownUnavailableCameras;
  if (sumStatuses !== s.totalRegisteredCameras) {
    errors.push(
      `Status breakdown sum (${sumStatuses}) !== totalRegisteredCameras (${s.totalRegisteredCameras})`
    );
  }

  return { valid: errors.length === 0, errors };
}
