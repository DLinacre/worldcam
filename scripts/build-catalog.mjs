#!/usr/bin/env node
/**
 * WorldCam 2.0 Reproducible Catalog Builder
 *
 * Clean-clone reproducible with ZERO manual /tmp prerequisites:
 * 1. Reads pinned GitHub commit SHAs & SHA-256 digests from data/upstream/sources-lock.json
 * 2. Downloads missing tarballs from codeload.github.com into .cache/upstream/ and verifies SHA-256
 * 3. Parses tar.gz archives in-memory via node:zlib + POSIX ustar/pax tar reader
 * 4. Merges committed open-data snapshots in data/upstream/*.json and providers-registry.json
 * 5. Pole-deduplicates co-located highway cameras while preserving curated landmarks & multi-format diversity
 * 6. Applies empirical browser verification overrides from data/upstream/verification-results.json (if present)
 * 7. Enforces catalog shrink protection and writes public/data/catalog.json & public/data/providers.json
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const UPSTREAM_DIR = path.join(ROOT_DIR, 'data', 'upstream');
const CACHE_DIR = path.join(ROOT_DIR, '.cache', 'upstream');
const OUT_DIR = path.join(ROOT_DIR, 'public', 'data');

const args = process.argv.slice(2);
const REFRESH_CACHE = args.includes('--refresh-upstream');
const VALIDATE_ONLY = args.includes('--validate-only');
const minCamArg = args.find((a) => a.startsWith('--min-cameras='));
const MIN_CAMERAS = minCamArg ? Number.parseInt(minCamArg.split('=')[1], 10) : 5200;

const BUILD_TIMESTAMP = '2026-12-04T12:00:00Z';
const NEXT_CHECK_AFTER = '2026-12-05T12:00:00Z';

const VALID_CATEGORIES = new Set([
  'traffic',
  'weather',
  'scenic',
  'volcano',
  'observatory',
  'water',
  'wildlife',
  'city',
]);

function normalizeCategory(rawCat) {
  if (VALID_CATEGORIES.has(rawCat)) return rawCat;
  if (rawCat === 'waterway' || rawCat === 'coast' || rawCat === 'harbor') return 'water';
  if (rawCat === 'mountain') return 'weather';
  if (rawCat === 'landmark') return 'scenic';
  return 'traffic';
}

function sha256Buffer(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function extractFilesFromTarGz(tarGzBuffer, wantedSuffixes) {
  const tarBuf = zlib.gunzipSync(tarGzBuffer);
  const extracted = new Map();
  let offset = 0;
  let paxPath = null;

  while (offset + 512 <= tarBuf.length) {
    const header = tarBuf.subarray(offset, offset + 512);
    let allZero = true;
    for (let i = 0; i < 512; i++) {
      if (header[i] !== 0) {
        allZero = false;
        break;
      }
    }
    if (allZero) break;

    const rawName = header.subarray(0, 100).toString('utf8').replace(/\0.*$/, '');
    const prefix = header.subarray(345, 500).toString('utf8').replace(/\0.*$/, '');
    const sizeOctal = header.subarray(124, 136).toString('utf8').replace(/\0.*$/, '').trim();
    const size = sizeOctal ? Number.parseInt(sizeOctal, 8) : 0;
    const typeFlag = String.fromCharCode(header[156] || 48);

    const dataStart = offset + 512;
    const dataEnd = dataStart + size;
    const paddedSize = Math.ceil(size / 512) * 512;

    if (typeFlag === 'x' || typeFlag === 'g') {
      const paxText = tarBuf.subarray(dataStart, dataEnd).toString('utf8');
      for (const line of paxText.split('\n')) {
        const spaceIdx = line.indexOf(' ');
        if (spaceIdx > 0) {
          const kv = line.slice(spaceIdx + 1);
          if (kv.startsWith('path=')) {
            paxPath = kv.slice(5);
          }
        }
      }
    } else {
      const fullPath = paxPath || (prefix ? `${prefix}/${rawName}` : rawName);
      paxPath = null;
      if (typeFlag === '0' || typeFlag === '\0') {
        const slashIdx = fullPath.indexOf('/');
        const relPath = slashIdx >= 0 ? fullPath.slice(slashIdx + 1) : fullPath;
        if (wantedSuffixes.includes(relPath)) {
          extracted.set(relPath, tarBuf.subarray(dataStart, dataEnd).toString('utf8'));
        }
      }
    }

    offset = dataStart + paddedSize;
  }

  return extracted;
}

async function ensureVerifiedArchive(archive) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const cacheFile = path.join(CACHE_DIR, `${archive.id}-${archive.commitSha.slice(0, 12)}.tar.gz`);

  let buf = null;
  if (!REFRESH_CACHE && fs.existsSync(cacheFile)) {
    buf = fs.readFileSync(cacheFile);
    const actualHash = sha256Buffer(buf);
    if (actualHash !== archive.sha256) {
      console.warn(`[cache] SHA-256 mismatch on ${cacheFile}, re-downloading...`);
      buf = null;
    }
  }

  if (!buf) {
    console.log(`[download] Fetching pinned archive ${archive.repo}@${archive.commitSha.slice(0, 12)}...`);
    try {
      const res = await fetch(archive.tarballUrl, {
        headers: { 'User-Agent': 'WorldCam-Catalog-Builder/2.0' },
        redirect: 'follow',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      buf = Buffer.from(await res.arrayBuffer());
    } catch (fetchErr) {
      buf = execFileSync('curl', ['-fsSL', '--max-time', '180', archive.tarballUrl], {
        maxBuffer: 200 * 1024 * 1024,
      });
      if (!buf || buf.length === 0) throw fetchErr;
    }
    const actualHash = sha256Buffer(buf);
    if (actualHash !== archive.sha256) {
      throw new Error(
        `Integrity verification failed for ${archive.id}: expected SHA-256 ${archive.sha256}, got ${actualHash}`
      );
    }
    fs.writeFileSync(cacheFile, buf);
  }

  const files = extractFilesFromTarGz(buf, archive.files);
  for (const needed of archive.files) {
    if (!files.has(needed)) {
      throw new Error(`Expected file "${needed}" missing from ${archive.id} archive`);
    }
  }
  return files;
}

function sampleGeographically(items, limit, getLatLon) {
  if (items.length <= limit) return items;
  const sorted = [...items].sort((a, b) => {
    const [latA, lonA] = getLatLon(a);
    const [latB, lonB] = getLatLon(b);
    const bandA = Math.round(latA * 2);
    const bandB = Math.round(latB * 2);
    if (bandA !== bandB) return bandA - bandB;
    return lonA - lonB;
  });
  const result = [];
  const step = sorted.length / limit;
  for (let i = 0; i < limit; i++) {
    result.push(sorted[Math.min(sorted.length - 1, Math.floor(i * step))]);
  }
  return result;
}

const JP_PREFECTURE_EN = {
  北海道: 'Hokkaido', 青森県: 'Aomori', 岩手県: 'Iwate', 宮城県: 'Miyagi', 秋田県: 'Akita',
  山形県: 'Yamagata', 福島県: 'Fukushima', 茨城県: 'Ibaraki', 栃木県: 'Tochigi', 群馬県: 'Gunma',
  埼玉県: 'Saitama', 千葉県: 'Chiba', 東京都: 'Tokyo', 神奈川県: 'Kanagawa', 新潟県: 'Niigata',
  富山県: 'Toyama', 石川県: 'Ishikawa', 福井県: 'Fukui', 山梨県: 'Yamanashi', 長野県: 'Nagano',
  岐阜県: 'Gifu', 静岡県: 'Shizuoka', 愛知県: 'Aichi', 三重県: 'Mie', 滋賀県: 'Shiga',
  京都府: 'Kyoto', 大阪府: 'Osaka', 兵庫県: 'Hyogo', 奈良県: 'Nara', 和歌山県: 'Wakayama',
  鳥取県: 'Tottori', 島根県: 'Shimane', 岡山県: 'Okayama', 広島県: 'Hiroshima', 山口県: 'Yamaguchi',
  徳島県: 'Tokushima', 香川県: 'Kagawa', 愛媛県: 'Ehime', 高知県: 'Kochi', 福岡県: 'Fukuoka',
  佐賀県: 'Saga', 長崎県: 'Nagasaki', 熊本県: 'Kumamoto', 大分県: 'Oita', 宮崎県: 'Miyazaki',
  鹿児島県: 'Kagoshima', 沖縄県: 'Okinawa',
};

function cleanSlug(str) {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

const BARNSLEY_CENTER = {
  name: 'Barnsley, South Yorkshire',
  lat: 53.5526,
  lon: -1.4797,
};

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function computeSourceFingerprint(cam) {
  const raw = `${cam.playbackType}|${cam.playbackUrl || ''}|${cam.fallbackUrl || ''}|${cam.sourceUrl || ''}`;
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16);
}

function inferVerificationMethod(cam) {
  if (cam.status === 'external_only' || cam.status === 'unavailable') return 'not_applicable';
  if (cam.status === 'dynamic') return 'dynamic_api';
  if (cam.playbackType === 'embed') {
    return String(cam.playbackUrl || '').includes('youtube')
      ? 'youtube_iframe_api'
      : 'browser_embed';
  }
  if (cam.playbackType === 'hls') return 'browser_hls';
  if (cam.playbackType === 'mp4') return 'browser_video';
  if (cam.playbackType === 'mjpeg') return 'browser_mjpeg';
  return 'browser_img';
}

function inferVerificationLevel(cam) {
  if (cam.status === 'unavailable') return 'unverified';
  if (cam.status === 'external_only' || cam.playbackType === 'external') return 'metadata_verified';
  if (!cam.browserVerified) {
    return 'metadata_verified';
  }
  if (cam.verificationMethod === 'youtube_oembed') {
    return 'thumbnail_verified';
  }
  if (cam.playbackType === 'hls' || cam.playbackType === 'mjpeg') {
    return 'continuous_live_verified';
  }
  if (cam.playbackType === 'embed') {
    return cam.verificationMethod === 'youtube_iframe_api' || cam.verificationMethod === 'browser_embed'
      ? 'continuous_live_verified'
      : 'thumbnail_verified';
  }
  return 'playback_verified';
}

function isLiveVideoPlayback(pt) {
  return pt === 'hls' || pt === 'mjpeg' || pt === 'embed';
}

function isContinuousLiveCamera(cam) {
  const playable =
    (cam.status === 'verified' || cam.status === 'dynamic') && cam.playbackType !== 'external';
  if (!playable || !isLiveVideoPlayback(cam.playbackType)) return false;
  return cam.verificationLevel === 'continuous_live_verified';
}

function makeUkRegionBucket(name) {
  return {
    name,
    total: 0,
    playable: 0,
    liveVideo: 0,
    embedPermitted: 0,
    refreshingClip: 0,
    snapshot: 0,
    externalOnly: 0,
    unavailable: 0,
  };
}

function accumulateUkBucket(
  bucket,
  { playable, liveVideo, embedPermitted, refreshingClip, snapshot, status }
) {
  bucket.total++;
  if (playable) bucket.playable++;
  if (liveVideo) bucket.liveVideo++;
  if (embedPermitted) bucket.embedPermitted++;
  if (refreshingClip) bucket.refreshingClip++;
  if (snapshot) bucket.snapshot++;
  if (status === 'external_only') bucket.externalOnly++;
  if (status === 'unavailable') bucket.unavailable++;
}

function computeSummary(cameras, providers) {
  let verifiedPlayableFeeds = 0;
  let dynamicLiveFeeds = 0;
  let liveVideoCameras = 0;
  let embedPermittedCameras = 0;
  let refreshingClipCameras = 0;
  let autoRefreshingClipCameras = 0;
  let loopingClipCameras = 0;
  let staticSnapshotCameras = 0;
  let dynamicSnapshotCameras = 0;
  let externalLinkOnlyCameras = 0;
  let knownUnavailableCameras = 0;

  const verificationBreakdown = {
    continuousLiveVerified: 0,
    playbackVerified: 0,
    playerLoadedOnly: 0,
    embedPermittedOnly: 0,
    thumbnailVerifiedOnly: 0,
    metadataVerifiedOnly: 0,
    unverified: 0,
  };

  const playbackTypeCounts = { hls: 0, mjpeg: 0, mp4: 0, image: 0, embed: 0, external: 0 };
  const categoryCounts = {
    traffic: 0,
    weather: 0,
    scenic: 0,
    volcano: 0,
    observatory: 0,
    water: 0,
    wildlife: 0,
    city: 0,
  };
  const continentMap = new Map();
  const countryMap = new Map();

  // UK & Yorkshire breakdown accumulators
  let totalUkRegistered = 0;
  let totalUkPlayable = 0;
  let totalUkLiveVideo = 0;
  let totalUkEmbedPermitted = 0;
  let totalUkRefreshingClips = 0;
  let totalUkSnapshots = 0;
  let totalUkExternalOnly = 0;
  let totalUkUnavailable = 0;
  let nearestPlayableToBarnsleyKm = null;
  let nearestPlayableToBarnsleyName = null;

  const proximityRadii = [10, 25, 50, 100, 200];
  const proximityBuckets = proximityRadii.map((radiusKm) => ({
    radiusKm,
    total: 0,
    playable: 0,
    liveVideo: 0,
    embedPermitted: 0,
    snapshot: 0,
    externalOnly: 0,
  }));

  const ukNationsOrder = ['England', 'Wales', 'Scotland', 'Northern Ireland'];
  const ukNationBuckets = new Map(ukNationsOrder.map((n) => [n, makeUkRegionBucket(n)]));

  const englishRegionsOrder = [
    'Yorkshire and the Humber',
    'London',
    'South East',
    'South West',
    'North East',
    'North West',
    'West Midlands',
    'East Midlands',
    'East of England',
  ];
  const englishRegionBuckets = new Map(englishRegionsOrder.map((r) => [r, makeUkRegionBucket(r)]));

  const yorkshireSubOrder = [
    'South Yorkshire',
    'West Yorkshire',
    'North Yorkshire',
    'East Riding of Yorkshire',
  ];
  const yorkshireSubBuckets = new Map(yorkshireSubOrder.map((s) => [s, makeUkRegionBucket(s)]));

  for (const cam of cameras) {
    const playable =
      (cam.status === 'verified' || cam.status === 'dynamic') && cam.playbackType !== 'external';
    const liveVideo = isContinuousLiveCamera(cam);
    const snapshot = playable && cam.playbackType === 'image';
    const embedPermitted =
      playable && isLiveVideoPlayback(cam.playbackType) && !liveVideo;
    const refreshingClip = playable && !liveVideo && !embedPermitted && !snapshot;

    const vLevel = cam.verificationLevel || inferVerificationLevel(cam);
    if (vLevel === 'continuous_live_verified') verificationBreakdown.continuousLiveVerified++;
    else if (vLevel === 'playback_verified') verificationBreakdown.playbackVerified++;
    else if (vLevel === 'player_loaded') verificationBreakdown.playerLoadedOnly++;
    else if (vLevel === 'embed_permitted') verificationBreakdown.embedPermittedOnly++;
    else if (vLevel === 'thumbnail_verified') verificationBreakdown.thumbnailVerifiedOnly++;
    else if (vLevel === 'metadata_verified') verificationBreakdown.metadataVerifiedOnly++;
    else verificationBreakdown.unverified++;

    if (cam.status === 'verified') verifiedPlayableFeeds++;
    else if (cam.status === 'dynamic') dynamicLiveFeeds++;
    else if (cam.status === 'external_only') externalLinkOnlyCameras++;
    else knownUnavailableCameras++;

    if (liveVideo) liveVideoCameras++;
    else if (embedPermitted) embedPermittedCameras++;
    else if (refreshingClip) {
      refreshingClipCameras++;
      if (cam.playbackType === 'mp4' && typeof cam.refreshSeconds === 'number' && cam.refreshSeconds > 0) {
        autoRefreshingClipCameras++;
      } else {
        loopingClipCameras++;
      }
    } else if (snapshot) {
      if (cam.status === 'dynamic') dynamicSnapshotCameras++;
      else staticSnapshotCameras++;
    }

    playbackTypeCounts[cam.playbackType] = (playbackTypeCounts[cam.playbackType] || 0) + 1;
    categoryCounts[cam.category] = (categoryCounts[cam.category] || 0) + 1;

    if (cam.continent) {
      const cont = continentMap.get(cam.continent) ?? { count: 0, playableCount: 0 };
      cont.count++;
      if (playable) cont.playableCount++;
      continentMap.set(cam.continent, cont);
    }

    const country = countryMap.get(cam.countryCode) ?? {
      code: cam.countryCode,
      name: cam.country,
      count: 0,
      playableCount: 0,
      liveVideoCount: 0,
      refreshingClipCount: 0,
      snapshotCount: 0,
    };
    country.count++;
    if (playable) country.playableCount++;
    if (liveVideo) country.liveVideoCount++;
    if (refreshingClip) country.refreshingClipCount++;
    if (snapshot) country.snapshotCount++;
    countryMap.set(cam.countryCode, country);

    if (cam.countryCode === 'GB') {
      totalUkRegistered++;
      if (playable) totalUkPlayable++;
      if (liveVideo) totalUkLiveVideo++;
      if (embedPermitted) totalUkEmbedPermitted++;
      if (refreshingClip) totalUkRefreshingClips++;
      if (snapshot) totalUkSnapshots++;
      if (cam.status === 'external_only') totalUkExternalOnly++;
      if (cam.status === 'unavailable') totalUkUnavailable++;

      const distKm = haversineKm(BARNSLEY_CENTER.lat, BARNSLEY_CENTER.lon, cam.lat, cam.lon);
      if (playable && (nearestPlayableToBarnsleyKm === null || distKm < nearestPlayableToBarnsleyKm)) {
        nearestPlayableToBarnsleyKm = Number(distKm.toFixed(1));
        nearestPlayableToBarnsleyName = cam.name;
      }

      for (const pb of proximityBuckets) {
        if (distKm <= pb.radiusKm) {
          pb.total++;
          if (playable) pb.playable++;
          if (liveVideo) pb.liveVideo++;
          if (embedPermitted) pb.embedPermitted++;
          if (snapshot) pb.snapshot++;
          if (cam.status === 'external_only') pb.externalOnly++;
        }
      }

      const flags = { playable, liveVideo, embedPermitted, refreshingClip, snapshot, status: cam.status };
      if (cam.ukNation) {
        if (!ukNationBuckets.has(cam.ukNation)) {
          ukNationBuckets.set(cam.ukNation, makeUkRegionBucket(cam.ukNation));
        }
        accumulateUkBucket(ukNationBuckets.get(cam.ukNation), flags);
      }
      if (cam.ukNation === 'England' && cam.ukRegion) {
        if (!englishRegionBuckets.has(cam.ukRegion)) {
          englishRegionBuckets.set(cam.ukRegion, makeUkRegionBucket(cam.ukRegion));
        }
        accumulateUkBucket(englishRegionBuckets.get(cam.ukRegion), flags);
      }
      if (cam.ukRegion === 'Yorkshire and the Humber' && cam.ukSubRegion) {
        if (!yorkshireSubBuckets.has(cam.ukSubRegion)) {
          yorkshireSubBuckets.set(cam.ukSubRegion, makeUkRegionBucket(cam.ukSubRegion));
        }
        accumulateUkBucket(yorkshireSubBuckets.get(cam.ukSubRegion), flags);
      }
    }
  }

  return {
    totalRegisteredCameras: cameras.length,
    totalInPagePlayable: verifiedPlayableFeeds + dynamicLiveFeeds,
    verifiedPlayableFeeds,
    dynamicLiveFeeds,
    liveVideoCameras,
    embedPermittedCameras,
    refreshingClipCameras,
    autoRefreshingClipCameras,
    loopingClipCameras,
    periodicSnapshotCameras: staticSnapshotCameras + dynamicSnapshotCameras,
    staticSnapshotCameras,
    dynamicSnapshotCameras,
    externalLinkOnlyCameras,
    knownUnavailableCameras,
    verificationBreakdown,
    supportedCountriesCount: countryMap.size,
    supportedContinentsCount: continentMap.size,
    verifiedProvidersCount: providers.length,
    playbackTypeCounts,
    categoryCounts,
    continents: Array.from(continentMap.entries())
      .map(([continent, s]) => ({ continent, count: s.count, playableCount: s.playableCount }))
      .sort((a, b) => b.count - a.count),
    countries: Array.from(countryMap.values()).sort((a, b) => b.count - a.count),
    ukCoverage: {
      barnsleyCenter: BARNSLEY_CENTER,
      totalUkRegistered,
      totalUkPlayable,
      totalUkLiveVideo,
      totalUkEmbedPermitted,
      totalUkRefreshingClips,
      totalUkSnapshots,
      totalUkExternalOnly,
      totalUkUnavailable,
      nearestPlayableToBarnsleyKm,
      nearestPlayableToBarnsleyName,
      proximityFromBarnsley: proximityBuckets,
      nations: Array.from(ukNationBuckets.values()),
      englishRegions: Array.from(englishRegionBuckets.values()),
      yorkshireSubRegions: Array.from(yorkshireSubBuckets.values()),
    },
  };
}

function validateCommittedCatalog() {
  const catalog = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'catalog.json'), 'utf8'));
  const providers = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'providers.json'), 'utf8'));
  if (!Array.isArray(catalog.cameras) || catalog.cameras.length < MIN_CAMERAS) {
    throw new Error(`Committed catalog has ${catalog.cameras?.length || 0} cameras (< ${MIN_CAMERAS})`);
  }
  const s = catalog.summary;
  if (s.totalRegisteredCameras !== catalog.cameras.length) {
    throw new Error('Summary totalRegisteredCameras mismatch');
  }
  if (s.totalInPagePlayable !== s.verifiedPlayableFeeds + s.dynamicLiveFeeds) {
    throw new Error('Summary totalInPagePlayable mismatch');
  }
  if (s.periodicSnapshotCameras !== s.staticSnapshotCameras + s.dynamicSnapshotCameras) {
    throw new Error('Summary periodicSnapshotCameras mismatch');
  }
  if (
    s.totalInPagePlayable !==
    s.liveVideoCameras +
      (s.embedPermittedCameras ?? 0) +
      (s.refreshingClipCameras ?? 0) +
      s.periodicSnapshotCameras
  ) {
    throw new Error('Summary delivery breakdown mismatch');
  }
  console.log(
    `[catalog:validate] OK: ${catalog.cameras.length} cameras across ${s.supportedCountriesCount} countries & ${providers.length} providers (UK: ${s.ukCoverage?.totalUkRegistered ?? 0}).`
  );
}

async function main() {
  if (VALIDATE_ONLY) {
    validateCommittedCatalog();
    return;
  }

  const lock = JSON.parse(fs.readFileSync(path.join(UPSTREAM_DIR, 'sources-lock.json'), 'utf8'));
  const providers = JSON.parse(fs.readFileSync(path.join(UPSTREAM_DIR, 'providers-registry.json'), 'utf8'));
  const providerById = new Map(providers.map((p) => [p.id, p]));

  const archiveFiles = new Map();
  for (const archive of lock.archives) {
    archiveFiles.set(archive.id, await ensureVerifiedArchive(archive));
  }

  const cameras = [];
  const seenIds = new Set();
  const seenUrls = new Set();
  const seenPoles = new Set();

  function addCamera(raw, { dedupePole = false } = {}) {
    const prov = providerById.get(raw.providerId);
    if (!prov) {
      throw new Error(`Unknown providerId "${raw.providerId}" on camera "${raw.id}"`);
    }

    const lat = Number(raw.lat ?? raw.latitude);
    const lon = Number(raw.lon ?? raw.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return;
    if (Math.abs(lat) < 0.0001 && Math.abs(lon) < 0.0001) return;

    const status = raw.status === 'live' ? 'verified' : raw.status;
    const playbackType = raw.playbackType ?? raw.streamType;
    const playbackUrl = raw.playbackUrl ?? raw.streamUrl ?? null;
    const sourceUrl = raw.sourceUrl ?? raw.officialPageUrl ?? prov.website;

    if ((status === 'verified' || status === 'dynamic') && playbackType !== 'external') {
      if (!raw.dynamicResolver && (!playbackUrl || !playbackUrl.startsWith('https://'))) {
        return;
      }
    }

    if (seenIds.has(raw.id)) return;
    if (playbackUrl && playbackType !== 'external' && seenUrls.has(playbackUrl)) return;

    if (dedupePole) {
      const poleKey = `${raw.providerId}:${lat.toFixed(4)}:${lon.toFixed(4)}`;
      if (seenPoles.has(poleKey)) return;
      seenPoles.add(poleKey);
    }

    seenIds.add(raw.id);
    if (playbackUrl && playbackType !== 'external') seenUrls.add(playbackUrl);

    let dynamicResolver = raw.dynamicResolver ?? null;
    let dynamicKey = raw.dynamicKey ?? null;
    if (typeof dynamicResolver === 'string' && dynamicResolver.startsWith('singapore-lta:')) {
      dynamicKey = dynamicResolver.split(':')[1];
      dynamicResolver = 'singapore-lta';
    }

    const featured = Boolean(raw.featured || (raw.tags && raw.tags.includes('featured')));
    const playable = (status === 'verified' || status === 'dynamic') && playbackType !== 'external';

    const cam = {
      id: raw.id,
      name: String(raw.name).trim(),
      country: raw.country,
      countryCode: raw.countryCode,
      city: String(raw.city || 'Regional').trim(),
      ...(raw.region ? { region: String(raw.region).trim() } : {}),
      ...(raw.ukNation ? { ukNation: raw.ukNation } : {}),
      ...(raw.ukRegion ? { ukRegion: String(raw.ukRegion).trim() } : {}),
      ...(raw.ukSubRegion ? { ukSubRegion: String(raw.ukSubRegion).trim() } : {}),
      ...(raw.continent ? { continent: raw.continent } : {}),
      lat: Number(lat.toFixed(6)),
      lon: Number(lon.toFixed(6)),
      category: normalizeCategory(raw.category),
      providerId: prov.id,
      sourceUrl,
      playbackUrl: status === 'external_only' ? sourceUrl : playbackUrl,
      playbackType,
      ...(raw.fallbackUrl ? { fallbackUrl: raw.fallbackUrl } : {}),
      ...(raw.previewUrl ? { previewUrl: raw.previewUrl } : {}),
      ...((raw.refreshSeconds ?? raw.refreshIntervalSec)
        ? { refreshSeconds: raw.refreshSeconds ?? raw.refreshIntervalSec }
        : {}),
      ...(dynamicResolver ? { dynamicResolver, dynamicKey } : {}),
      status,
      verifiedAt: raw.lastVerifiedAt || BUILD_TIMESTAMP,
      lastReviewedAt: BUILD_TIMESTAMP,
      lastVerifiedAt: raw.lastVerifiedAt || BUILD_TIMESTAMP,
      lastSuccessAt: playable ? raw.lastSuccessAt ?? null : null,
      browserVerified: Boolean(raw.browserVerified ?? false),
      verificationMethod:
        raw.verificationMethod || inferVerificationMethod({ status, playbackType, playbackUrl }),
      ...(raw.verificationError ? { verificationError: raw.verificationError } : {}),
      nextCheckAfter: NEXT_CHECK_AFTER,
      ...(featured ? { featured: true } : {}),
      ...(raw.note || raw.verificationError
        ? { note: raw.note || raw.verificationError }
        : {}),
      ...(raw.tags?.length ? { tags: Array.from(new Set(raw.tags)) } : {}),
    };
    cam.sourceFingerprint = computeSourceFingerprint(cam);
    cam.verificationLevel = raw.verificationLevel || inferVerificationLevel(cam);

    cameras.push(cam);
  }

  // 1. Curated Landmarks & Direct Agency Portals
  const curated = JSON.parse(fs.readFileSync(path.join(UPSTREAM_DIR, 'curated-landmarks.json'), 'utf8'));
  for (const c of curated.cameras) addCamera(c);

  // 1b. WorldCam 2.1 Barnsley, Yorkshire, England & UK Expansion
  const ukExpansion = JSON.parse(fs.readFileSync(path.join(UPSTREAM_DIR, 'uk-expansion.json'), 'utf8'));
  for (const c of ukExpansion.cameras) addCamera(c);

  // 2. USGS Volcanoes (HVO + AshCam API)
  const usgsVolcanoes = JSON.parse(fs.readFileSync(path.join(UPSTREAM_DIR, 'usgs-volcanoes.json'), 'utf8'));
  for (const c of usgsVolcanoes.cameras) addCamera({ ...c, providerId: 'usgs-volcanoes' });

  // 3. Norway Statens vegvesen OGC Arctic & Fjord Cameras
  const vegvesenNo = JSON.parse(fs.readFileSync(path.join(UPSTREAM_DIR, 'vegvesen-norway.json'), 'utf8'));
  for (const c of vegvesenNo.cameras) addCamera({ ...c, providerId: 'vegvesen-no' });

  // 4. City of Calgary Open Data (Socrata k7p9-kppz)
  const calgary = JSON.parse(fs.readFileSync(path.join(UPSTREAM_DIR, 'calgary-open-data.json'), 'utf8'));
  for (const c of calgary.cameras) {
    addCamera({
      id: c.id,
      name: c.name,
      city: 'Calgary',
      region: 'Alberta',
      country: 'Canada',
      countryCode: 'CA',
      continent: 'North America',
      latitude: c.latitude,
      longitude: c.longitude,
      category: 'traffic',
      streamType: 'image',
      streamUrl: c.streamUrl,
      previewUrl: c.streamUrl,
      officialPageUrl: 'https://data.calgary.ca/Transportation-Transit/Traffic-Cameras/k7p9-kppz',
      providerId: 'calgary-ca',
      status: 'live',
      refreshIntervalSec: 60,
      tags: ['calgary', 'alberta', 'canada', 'open-data'],
    });
  }

  // 5. Open Data Hub South Tyrol & Autobrennero CC0 Webcams (Italy)
  const southTyrol = JSON.parse(fs.readFileSync(path.join(UPSTREAM_DIR, 'opendatahub-southtyrol.json'), 'utf8'));
  for (const c of southTyrol.cameras) {
    addCamera({
      id: c.id,
      name: c.name,
      city: c.city,
      region: c.region,
      country: 'Italy',
      countryCode: 'IT',
      continent: 'Europe',
      latitude: c.latitude,
      longitude: c.longitude,
      category: c.category,
      streamType: 'image',
      streamUrl: c.streamUrl,
      previewUrl: c.streamUrl,
      officialPageUrl: 'https://www.autobrennero.it/en/on-the-road/realtime-traffic/webcam/',
      providerId: 'opendatahub-it',
      status: 'live',
      refreshIntervalSec: 240,
      featured: Boolean(c.featured),
      tags: ['italy', 'alps', 'dolomites', 'cc0'],
    });
  }

  // 6. SIATA Medellín & Valle de Aburrá Environmental Cameras (Colombia)
  const siata = JSON.parse(fs.readFileSync(path.join(UPSTREAM_DIR, 'siata-medellin.json'), 'utf8'));
  for (const c of siata.cameras) {
    addCamera({
      id: c.id,
      name: c.name,
      city: c.city,
      region: c.region,
      country: 'Colombia',
      countryCode: 'CO',
      continent: 'South America',
      latitude: c.latitude,
      longitude: c.longitude,
      category: c.category,
      streamType: 'image',
      streamUrl: c.streamUrl,
      previewUrl: c.streamUrl,
      officialPageUrl: 'https://siata.gov.co/',
      providerId: 'siata-co',
      status: 'live',
      refreshIntervalSec: 300,
      featured: Boolean(c.featured),
      tags: ['medellin', 'andes', 'colombia', 'siata'],
    });
  }

  // 7. Live-Environment-Streams (CC BY 4.0) — HLS, MP4 & MJPEG Live Video Streams
  const lesGeoJson = JSON.parse(archiveFiles.get('live-environment-streams').get('streams.geojson'));
  const lesByFamily = new Map();
  for (const feat of lesGeoJson.features) {
    const sf = feat.properties?.source_family;
    if (!sf) continue;
    if (!lesByFamily.has(sf)) lesByFamily.set(sf, []);
    lesByFamily.get(sf).push(feat);
  }

  // 7a. Hessen Mobil Germany (MP4)
  for (const feat of lesByFamily.get('hessen_mobil') || []) {
    const [lon, lat] = feat.geometry.coordinates;
    const rawName = feat.properties.name.replace(/^Germany\s*-\s*Hessen\s*-\s*/i, '');
    addCamera({
      id: `de-hessen-${cleanSlug(rawName)}`,
      name: `Hessen Autobahn — ${rawName}`,
      city: rawName.split('|')[1]?.trim() || 'Frankfurt Rhine-Main',
      region: 'Hesse',
      country: 'Germany',
      countryCode: 'DE',
      continent: 'Europe',
      lat,
      lon,
      category: 'traffic',
      playbackType: 'mp4',
      playbackUrl: feat.properties.url,
      sourceUrl: 'https://verkehrsservice.hessen.de/',
      providerId: 'hessen-mobil-de',
      status: 'verified',
      tags: ['autobahn', 'hessen', 'mp4', 'germany'],
    });
  }

  // 7b. Norway Statens vegvesen HLS Video Streams (all 106 nationwide)
  for (const feat of lesByFamily.get('vegvesen_video') || []) {
    const [lon, lat] = feat.geometry.coordinates;
    const cleanName = feat.properties.name.replace(/^NO\s*-\s*/i, '');
    const region = cleanName.split('-')[0]?.trim() || 'Norway';
    const camCode = feat.properties.url.match(/\/public\/([^/]+)\/manifest\.m3u8/)?.[1];
    const fallbackImg = camCode ? `https://kamera.atlas.vegvesen.no/public/${camCode}/orig.jpg` : undefined;
    addCamera(
      {
        id: `no-hls-${cleanSlug(camCode || cleanName)}`,
        name: cleanName,
        city: region,
        region,
        country: 'Norway',
        countryCode: 'NO',
        continent: 'Europe',
        lat,
        lon,
        category: 'traffic',
        playbackType: 'hls',
        playbackUrl: feat.properties.url,
        fallbackUrl: fallbackImg,
        previewUrl: fallbackImg,
        sourceUrl: 'https://www.vegvesen.no/trafikkinformasjon/reiseinformasjon/webkamera/',
        providerId: 'vegvesen-no',
        status: 'verified',
        tags: ['norway', 'hls', 'scandinavia', 'vegvesen'],
      },
      { dedupePole: true }
    );
  }

  // 7c. Taiwan Keelung City Live MJPEG Streams (all 63)
  for (const feat of lesByFamily.get('tdx_city_cctv') || []) {
    const [lon, lat] = feat.geometry.coordinates;
    const urlNorm = feat.properties.url.replace('https://CCTV.KLCG.GOV.TW:443/', 'https://cctv.klcg.gov.tw/');
    const code = urlNorm.split('/').pop();
    addCamera(
      {
        id: `tw-keelung-${cleanSlug(code)}`,
        name: feat.properties.name.replace(/^TW\s*-\s*Keelung\s*-\s*/i, 'Keelung Harbor City — '),
        city: 'Keelung',
        region: 'Keelung',
        country: 'Taiwan',
        countryCode: 'TW',
        continent: 'Asia',
        lat,
        lon,
        category: 'city',
        playbackType: 'mjpeg',
        playbackUrl: urlNorm,
        sourceUrl: 'https://cctv.klcg.gov.tw/',
        providerId: 'keelung-tw',
        status: 'verified',
        tags: ['keelung', 'taiwan', 'mjpeg', 'live-video'],
      },
      { dedupePole: true }
    );
  }

  // 7d. Thailand Department of Highways (TrafficVision HLS — sample 45)
  for (const feat of sampleGeographically(
    lesByFamily.get('trafficvision') || [],
    45,
    (f) => [f.geometry.coordinates[1], f.geometry.coordinates[0]]
  )) {
    const [lon, lat] = feat.geometry.coordinates;
    const cleanName = feat.properties.name.replace(/^TH\s*-\s*/i, '');
    const region = cleanName.split('-')[0]?.trim() || 'Thailand';
    addCamera(
      {
        id: `th-doh-${cleanSlug(cleanName)}`,
        name: `Thailand Highway — ${cleanName}`,
        city: region,
        region,
        country: 'Thailand',
        countryCode: 'TH',
        continent: 'Asia',
        lat,
        lon,
        category: 'traffic',
        playbackType: 'hls',
        playbackUrl: feat.properties.url,
        sourceUrl: 'https://www.highwaytraffic.go.th/',
        providerId: 'doh-th',
        status: 'verified',
        tags: ['thailand', 'hls', 'southeast-asia'],
      },
      { dedupePole: true }
    );
  }

  // 7e. Indonesian Municipal Dishub HLS Streams
  const idHttpsFamilies = [
    ['cctv-jogjakota', 'Yogyakarta', 'DI Yogyakarta', 25],
    ['atcs-denpasar', 'Denpasar', 'Bali', 25],
    ['atcs-bandung', 'Bandung', 'West Java', 15],
    ['cctv-magelang', 'Magelang', 'Central Java', 12],
    ['cctv-salatiga', 'Salatiga', 'Central Java', 10],
    ['cctv-wonosobo', 'Wonosobo', 'Central Java', 10],
  ];
  for (const [sf, city, region, cap] of idHttpsFamilies) {
    const picked = sampleGeographically(
      (lesByFamily.get(sf) || []).filter((f) => String(f.properties.url || '').startsWith('https://')),
      cap,
      (f) => [f.geometry.coordinates[1], f.geometry.coordinates[0]]
    );
    for (const feat of picked) {
      const [lon, lat] = feat.geometry.coordinates;
      const cleanName = feat.properties.name.replace(/^ID\s*-\s*/i, '');
      addCamera(
        {
          id: `id-${sf}-${cleanSlug(cleanName)}`,
          name: cleanName,
          city,
          region,
          country: 'Indonesia',
          countryCode: 'ID',
          continent: 'Asia',
          lat,
          lon,
          category: 'city',
          playbackType: 'hls',
          playbackUrl: feat.properties.url,
          sourceUrl: 'https://cctv.jogjakota.go.id/',
          providerId: 'dishub-id',
          status: 'verified',
          tags: ['indonesia', city.toLowerCase(), 'hls', 'dishub'],
        },
        { dedupePole: true }
      );
    }
  }
  for (const feat of (lesByFamily.get('cctv-cirebon') || []).slice(0, 2)) {
    const [lon, lat] = feat.geometry.coordinates;
    const cleanName = feat.properties.name.replace(/^ID\s*-\s*/i, '');
    addCamera({
      id: `id-cirebon-${cleanSlug(cleanName)}`,
      name: `${cleanName} (Plain HTTP Upstream)`,
      city: 'Cirebon',
      region: 'West Java',
      country: 'Indonesia',
      countryCode: 'ID',
      continent: 'Asia',
      lat,
      lon,
      category: 'traffic',
      playbackType: 'external',
      sourceUrl: 'https://cirebonkota.go.id/',
      providerId: 'dishub-cirebon-id',
      status: 'external_only',
      note: 'Upstream stream uses unencrypted http://; linked externally rather than proxied.',
      tags: ['indonesia', 'cirebon'],
    });
  }

  // 7f. Caltrans HLS Live Video (sample 160 across California)
  for (const feat of sampleGeographically(
    lesByFamily.get('caltrans') || [],
    160,
    (f) => [f.geometry.coordinates[1], f.geometry.coordinates[0]]
  )) {
    const [lon, lat] = feat.geometry.coordinates;
    const cleanName = feat.properties.name.replace(/^US\s*-\s*CA\s*-\s*/i, '');
    addCamera(
      {
        id: `us-caltrans-hls-${cleanSlug(cleanName)}`,
        name: `California — ${cleanName}`,
        city: cleanName.split(':')[0]?.trim().slice(0, 40) || 'California',
        region: 'California',
        country: 'United States',
        countryCode: 'US',
        continent: 'North America',
        lat,
        lon,
        category: 'traffic',
        playbackType: 'hls',
        playbackUrl: feat.properties.url,
        sourceUrl: 'https://cwwp2.dot.ca.gov/vm/iframemap.htm',
        providerId: 'caltrans-hls',
        status: 'verified',
        tags: ['california', 'caltrans', 'hls'],
      },
      { dedupePole: true }
    );
  }

  // 7g. US State DOT Open HLS Networks (VA, MN, IA, MD, WA-Seattle, LA, DE, HI)
  const usDotFamilies = [
    ['goakamai_hdot', 'Honolulu', 'Hawaii', 40],
    ['seattle_sdot', 'Seattle', 'Washington', 40],
    ['vdot', 'Virginia', 'Virginia', 45],
    ['mndot', 'Twin Cities', 'Minnesota', 45],
    ['mdsha', 'Maryland', 'Maryland', 35],
    ['iowa_dot', 'Iowa', 'Iowa', 35],
    ['ladotd_511', 'Louisiana', 'Louisiana', 30],
    ['deldot', 'Delaware', 'Delaware', 30],
  ];
  for (const [sf, defaultCity, stateName, cap] of usDotFamilies) {
    const picked = sampleGeographically(
      (lesByFamily.get(sf) || []).filter((f) => String(f.properties.url || '').startsWith('https://')),
      cap,
      (f) => [f.geometry.coordinates[1], f.geometry.coordinates[0]]
    );
    for (const feat of picked) {
      const [lon, lat] = feat.geometry.coordinates;
      const cleanName = feat.properties.name.replace(/^US\s*-\s*[A-Z]{2}\s*-\s*/i, '');
      addCamera(
        {
          id: `us-${sf}-${cleanSlug(cleanName)}`,
          name: `${stateName} — ${cleanName}`,
          city: defaultCity,
          region: stateName,
          country: 'United States',
          countryCode: 'US',
          continent: 'North America',
          lat,
          lon,
          category: sf === 'goakamai_hdot' || sf === 'seattle_sdot' ? 'city' : 'traffic',
          playbackType: 'hls',
          playbackUrl: feat.properties.url,
          sourceUrl: 'https://github.com/william-ricchiuti/Live-Environment-Streams',
          providerId: 'us-dot-hls',
          status: 'verified',
          tags: ['usa', stateName.toLowerCase().replace(/\s+/g, '-'), 'hls'],
        },
        { dedupePole: true }
      );
    }
  }

  // 8. Open-Webcam-Atlas — Verified Open Government Agencies Only (Pole-Deduplicated)
  const atlasRaw = JSON.parse(archiveFiles.get('open-webcam-atlas').get('data/cameras.json'));
  const atlasList = atlasRaw.cameras || atlasRaw;
  const atlasBySrc = new Map();
  for (const item of atlasList) {
    if (!atlasBySrc.has(item.src)) atlasBySrc.set(item.src, []);
    atlasBySrc.get(item.src).push(item);
  }

  // 8a. Transport for London (TfL) JamCams — all ~800 refreshing MP4 clips + JPG fallback
  for (const c of (atlasBySrc.get('TfL JamCams') || []).filter((x) => x.video && x.img)) {
    addCamera(
      {
        id: cleanSlug(c.id),
        name: `London — ${c.name}`,
        city: 'London',
        region: 'London',
        ukNation: 'England',
        ukRegion: 'London',
        ukSubRegion: 'Greater London',
        country: 'United Kingdom',
        countryCode: 'GB',
        continent: 'Europe',
        lat: c.lat,
        lon: c.lon,
        category: 'city',
        playbackType: 'mp4',
        playbackUrl: c.video,
        fallbackUrl: c.img,
        previewUrl: c.img,
        sourceUrl: 'https://tfl.gov.uk/traffic/status/',
        providerId: 'tfl-jamcams',
        status: 'verified',
        refreshSeconds: 300,
        featured: c.name.includes('Westminster') || c.name.includes('Tower Bridge') || c.name.includes('Piccadilly'),
        tags: ['london', 'england', 'uk', 'tfl', 'jamcam', 'mp4', 'refreshing-clip'],
      },
      { dedupePole: true }
    );
  }

  // 8b. Fintraffic Digitraffic Finland (CC BY 4.0 — pole-deduplicated ~1,100 nationwide stations)
  for (const c of atlasBySrc.get('Digitraffic Finland') || []) {
    const isLapland = c.lat >= 66.5;
    addCamera(
      {
        id: cleanSlug(c.id),
        name: `Finland ${isLapland ? 'Lapland ' : ''}WeatherCam — ${c.name}`,
        city: c.name.split(/[,/]/)[0]?.trim() || 'Finland',
        region: isLapland ? 'Lapland' : 'Finland',
        country: 'Finland',
        countryCode: 'FI',
        continent: 'Europe',
        lat: c.lat,
        lon: c.lon,
        category: 'weather',
        playbackType: 'image',
        playbackUrl: c.img,
        previewUrl: c.img,
        sourceUrl: 'https://liikennetilanne.fintraffic.fi/',
        providerId: 'digitraffic-fi',
        status: 'verified',
        refreshSeconds: c.refresh || 600,
        tags: ['finland', 'nordic', 'cc-by-4.0', ...(isLapland ? ['arctic', 'lapland'] : [])],
      },
      { dedupePole: true }
    );
  }

  // 8c. Vegagerðin Iceland (pole-deduplicated ring-road, fjord & highland cameras)
  for (const c of atlasBySrc.get('Vegagerðin') || []) {
    const place = c.name.split(':')[0]?.trim() || 'Iceland';
    addCamera(
      {
        id: cleanSlug(c.id),
        name: `Iceland — ${c.name}`,
        city: place,
        region: 'Iceland',
        country: 'Iceland',
        countryCode: 'IS',
        continent: 'Europe',
        lat: c.lat,
        lon: c.lon,
        category: 'weather',
        playbackType: 'image',
        playbackUrl: c.img,
        previewUrl: c.img,
        sourceUrl: 'https://umferdin.is/en/cameras',
        providerId: 'vegagerdin-is',
        status: 'verified',
        refreshSeconds: c.refresh || 600,
        tags: ['iceland', 'nordic', 'volcanic-island', 'weather'],
      },
      { dedupePole: true }
    );
  }

  // 8d. DriveBC Canada (OGL-BC — pole-deduplicated highway & mountain pass cams)
  for (const c of atlasBySrc.get('DriveBC') || []) {
    const shortTitle = c.name.split(':')[0]?.trim() || c.name.slice(0, 60);
    addCamera(
      {
        id: cleanSlug(c.id),
        name: `British Columbia — ${shortTitle}`,
        city: shortTitle.replace(/\s*-\s*[NSEW]$/i, '').trim(),
        region: 'British Columbia',
        country: 'Canada',
        countryCode: 'CA',
        continent: 'North America',
        lat: c.lat,
        lon: c.lon,
        category: 'weather',
        playbackType: 'image',
        playbackUrl: c.img,
        previewUrl: c.img,
        sourceUrl: c.url || 'https://www.drivebc.ca/',
        providerId: 'drivebc-ca',
        status: 'verified',
        refreshSeconds: c.refresh || 600,
        tags: ['canada', 'british-columbia', 'rockies', 'drivebc'],
      },
      { dedupePole: true }
    );
  }

  // 8e. Hong Kong Transport Department (DATA.GOV.HK — pole-deduplicated)
  for (const c of atlasBySrc.get('HK Transport Dept') || []) {
    const cleanTitle = c.name.replace(/\s*\[[A-Z0-9]+\]\s*$/, '').trim();
    addCamera(
      {
        id: cleanSlug(c.id),
        name: `Hong Kong — ${cleanTitle}`,
        city: 'Hong Kong',
        region: 'Hong Kong SAR',
        country: 'Hong Kong',
        countryCode: 'HK',
        continent: 'Asia',
        lat: c.lat,
        lon: c.lon,
        category: 'city',
        playbackType: 'image',
        playbackUrl: c.img,
        previewUrl: c.img,
        sourceUrl: 'https://www.hkemobility.gov.hk/en/traffic-information/live/cctv',
        providerId: 'hktd-hk',
        status: 'verified',
        refreshSeconds: 120,
        tags: ['hong-kong', 'asia', 'open-data', 'city'],
      },
      { dedupePole: true }
    );
  }

  // 8f. Live Traffic NSW Australia (CC BY 4.0 AU)
  for (const c of atlasBySrc.get('Live Traffic NSW') || []) {
    const suburbMatch = c.name.match(/\(([^)]+)\)/);
    const city = suburbMatch ? suburbMatch[1] : 'Sydney / NSW';
    addCamera(
      {
        id: cleanSlug(c.id),
        name: `NSW — ${c.name.split(':')[0]?.trim() || c.name}`,
        city,
        region: 'New South Wales',
        country: 'Australia',
        countryCode: 'AU',
        continent: 'Oceania',
        lat: c.lat,
        lon: c.lon,
        category: 'traffic',
        playbackType: 'image',
        playbackUrl: c.img,
        previewUrl: c.img,
        sourceUrl: 'https://www.livetraffic.com/',
        providerId: 'nsw-traffic-au',
        status: 'verified',
        refreshSeconds: 60,
        tags: ['australia', 'sydney', 'nsw', 'cc-by-4.0'],
      },
      { dedupePole: true }
    );
  }

  // 8g. QLDTraffic Australia (CC BY 4.0 AU)
  for (const c of atlasBySrc.get('QLDTraffic') || []) {
    const locality = c.name.split('-')[0]?.trim() || 'Brisbane';
    addCamera(
      {
        id: cleanSlug(c.id),
        name: `Queensland — ${c.name}`,
        city: locality,
        region: 'Queensland',
        country: 'Australia',
        countryCode: 'AU',
        continent: 'Oceania',
        lat: c.lat,
        lon: c.lon,
        category: 'traffic',
        playbackType: 'image',
        playbackUrl: c.img,
        previewUrl: c.img,
        sourceUrl: 'https://qldtraffic.qld.gov.au/',
        providerId: 'qld-traffic-au',
        status: 'verified',
        refreshSeconds: 60,
        tags: ['australia', 'queensland', 'brisbane', 'cc-by-4.0'],
      },
      { dedupePole: true }
    );
  }

  // 8h. NZTA Waka Kotahi New Zealand (CC BY 4.0)
  for (const c of atlasBySrc.get('NZTA') || []) {
    const island = c.lat < -41.3 ? 'South Island' : 'North Island';
    const city =
      c.lat > -37.2
        ? 'Auckland'
        : c.lat > -41.4 && c.lat < -41.1
        ? 'Wellington'
        : c.lat < -44.8
        ? 'Queenstown / Otago'
        : 'Christchurch / Canterbury';
    addCamera(
      {
        id: cleanSlug(c.id),
        name: `New Zealand — ${c.name}`,
        city,
        region: island,
        country: 'New Zealand',
        countryCode: 'NZ',
        continent: 'Oceania',
        lat: c.lat,
        lon: c.lon,
        category: c.lat < -44.0 ? 'scenic' : 'traffic',
        playbackType: 'image',
        playbackUrl: c.img,
        previewUrl: c.img,
        sourceUrl: 'https://www.journeys.nzta.govt.nz/highway-conditions',
        providerId: 'nzta-nz',
        status: 'verified',
        refreshSeconds: 300,
        tags: ['new-zealand', 'oceania', 'nzta', 'cc-by-4.0'],
      },
      { dedupePole: true }
    );
  }

  // 8i. USGS HIVIS Hydrologic & Coastal Cameras (US Public Domain — including PR & GU territories!)
  for (const c of atlasBySrc.get('USGS HIVIS') || []) {
    const shortTitle = c.name.split(' Monitoring location')[0]?.trim() || c.name.slice(0, 70);
    const stateCode = c.id.match(/^usgs-([A-Z]{2})_/)?.[1] || 'US';
    const isPR = stateCode === 'PR' || c.country === 'PR';
    const isGU = stateCode === 'GU' || c.country === 'GU';
    addCamera(
      {
        id: cleanSlug(c.id),
        name: `USGS RiverCam — ${shortTitle}`,
        city: shortTitle.split(' near ')[1]?.split(',')[0]?.trim() || shortTitle.slice(0, 32),
        region: stateCode,
        country: isPR ? 'Puerto Rico' : isGU ? 'Guam' : 'United States',
        countryCode: isPR ? 'PR' : isGU ? 'GU' : 'US',
        continent: isGU ? 'Oceania' : 'North America',
        lat: c.lat,
        lon: c.lon,
        category: 'water',
        playbackType: 'image',
        playbackUrl: c.img,
        previewUrl: c.img,
        sourceUrl: c.url || 'https://apps.usgs.gov/hivis/',
        providerId: 'usgs-hivis',
        status: 'verified',
        refreshSeconds: 900,
        tags: ['usgs', 'river', 'hydrology', 'water', 'public-domain'],
      },
      { dedupePole: true }
    );
  }

  // 8j. Kyoto Official Tourism YouTube Live Cameras (all 23 official Kyoto shrines/temples/streets)
  for (const c of atlasBySrc.get('Kyoto Official Tourism') || []) {
    if (!c.embed) continue;
    addCamera({
      id: cleanSlug(c.id),
      name: c.name,
      city: 'Kyoto',
      region: 'Kyoto Prefecture',
      country: 'Japan',
      countryCode: 'JP',
      continent: 'Asia',
      lat: c.lat,
      lon: c.lon,
      category: 'scenic',
      playbackType: 'embed',
      playbackUrl: c.embed,
      previewUrl: c.img,
      sourceUrl: c.url,
      providerId: 'kyoto-tourism-jp',
      status: 'verified',
      featured: true,
      tags: ['kyoto', 'japan', 'temple', 'shrine', 'live-video'],
    });
  }

  // 8k. Osaka & Hyogo River Monitoring Cameras
  for (const c of atlasBySrc.get('Osaka Prefecture Rivers') || []) {
    addCamera(
      {
        id: cleanSlug(c.id),
        name: `Osaka River — ${c.name}`,
        city: 'Osaka',
        region: 'Osaka Prefecture',
        country: 'Japan',
        countryCode: 'JP',
        continent: 'Asia',
        lat: c.lat,
        lon: c.lon,
        category: 'water',
        playbackType: 'image',
        playbackUrl: c.img,
        previewUrl: c.img,
        sourceUrl: c.url,
        providerId: 'osaka-rivers-jp',
        status: 'verified',
        refreshSeconds: 300,
        tags: ['osaka', 'japan', 'river', 'water'],
      },
      { dedupePole: true }
    );
  }
  for (const c of atlasBySrc.get('Hyogo Prefecture Rivers') || []) {
    addCamera(
      {
        id: cleanSlug(c.id),
        name: `Hyogo / Kobe River & Dam — ${c.name}`,
        city: 'Kobe',
        region: 'Hyogo Prefecture',
        country: 'Japan',
        countryCode: 'JP',
        continent: 'Asia',
        lat: c.lat,
        lon: c.lon,
        category: 'water',
        playbackType: 'image',
        playbackUrl: c.img,
        previewUrl: c.img,
        sourceUrl: c.url,
        providerId: 'hyogo-rivers-jp',
        status: 'verified',
        refreshSeconds: 300,
        tags: ['kobe', 'hyogo', 'japan', 'dam', 'water'],
      },
      { dedupePole: true }
    );
  }

  // 8l. WSDOT & ODOT TripCheck Pacific Northwest (sample 120 each)
  for (const c of sampleGeographically(atlasBySrc.get('WSDOT') || [], 120, (x) => [x.lat, x.lon])) {
    addCamera(
      {
        id: cleanSlug(c.id),
        name: `Washington — ${c.name}`,
        city: 'Washington State',
        region: 'Washington',
        country: 'United States',
        countryCode: 'US',
        continent: 'North America',
        lat: c.lat,
        lon: c.lon,
        category: 'traffic',
        playbackType: 'image',
        playbackUrl: c.img,
        previewUrl: c.img,
        sourceUrl: 'https://wsdot.com/travel/real-time/map',
        providerId: 'wsdot-odot-us',
        status: 'verified',
        refreshSeconds: 120,
        tags: ['washington', 'pacific-northwest', 'wsdot'],
      },
      { dedupePole: true }
    );
  }
  for (const c of sampleGeographically(atlasBySrc.get('ODOT TripCheck') || [], 120, (x) => [x.lat, x.lon])) {
    const safeImg = c.img.replace(/ /g, '%20');
    addCamera(
      {
        id: cleanSlug(c.id),
        name: `Oregon — ${c.name}`,
        city: c.name.split('-')[0]?.trim() || 'Oregon',
        region: 'Oregon',
        country: 'United States',
        countryCode: 'US',
        continent: 'North America',
        lat: c.lat,
        lon: c.lon,
        category: 'traffic',
        playbackType: 'image',
        playbackUrl: safeImg,
        previewUrl: safeImg,
        sourceUrl: 'https://tripcheck.com/',
        providerId: 'wsdot-odot-us',
        status: 'verified',
        refreshSeconds: 300,
        tags: ['oregon', 'pacific-northwest', 'tripcheck'],
      },
      { dedupePole: true }
    );
  }

  // 9. Gods-Eye-View (MIT) — City of Tallinn Municipal Cameras & Japan MLIT Nationwide River Cameras
  const tallinnRaw = JSON.parse(archiveFiles.get('gods-eye-view').get('config/cctv_sources.tallinn.json'));
  for (const c of tallinnRaw) {
    if (!String(c.url || '').startsWith('https://ristmikud.tallinn.ee/')) continue;
    addCamera(
      {
        id: `ee-${cleanSlug(c.id)}`,
        name: `Tallinn — ${c.name}`,
        city: 'Tallinn',
        region: 'Harju County',
        country: 'Estonia',
        countryCode: 'EE',
        continent: 'Europe',
        lat: c.lat,
        lon: c.lon,
        category: 'city',
        playbackType: 'image',
        playbackUrl: c.url,
        previewUrl: c.url,
        sourceUrl: 'https://ristmikud.tallinn.ee/',
        providerId: 'tallinn-ee',
        status: 'verified',
        refreshSeconds: 60,
        featured: c.name.includes('Viru väljak'),
        tags: ['tallinn', 'estonia', 'baltic', 'city', 'open-data'],
      },
      { dedupePole: true }
    );
  }

  const gevWorldRaw = JSON.parse(
    archiveFiles.get('gods-eye-view').get('config/cctv_sources.world-image-cameras.json')
  );
  for (const c of gevWorldRaw) {
    if (c.sourceKind !== 'mlit-river' || !String(c.url || '').startsWith('https://cam.river.go.jp/')) {
      continue;
    }
    const jpPref = String(c.city || '').replace(/,\s*JP$/i, '').trim();
    const enPref = JP_PREFECTURE_EN[jpPref] || 'Japan';
    addCamera(
      {
        id: `jp-mlit-${cleanSlug(c.id.replace(/^world-jp-river-/, ''))}`,
        name: `Japan RiverCam (${enPref}) — ${c.name}`,
        city: enPref,
        region: jpPref ? `${enPref} (${jpPref})` : enPref,
        country: 'Japan',
        countryCode: 'JP',
        continent: 'Asia',
        lat: c.lat,
        lon: c.lon,
        category: 'water',
        playbackType: 'image',
        playbackUrl: c.url,
        previewUrl: c.url,
        sourceUrl: 'https://www.river.go.jp/',
        providerId: 'mlit-river-jp',
        status: 'verified',
        refreshSeconds: 600,
        tags: ['japan', enPref.toLowerCase(), 'mlit', 'river', 'cc-by-4.0'],
      },
      { dedupePole: true }
    );
  }

  // 10. Apply empirical real-browser verification overrides if data/upstream/verification-results.json exists
  const verificationFile = path.join(UPSTREAM_DIR, 'verification-results.json');
  if (fs.existsSync(verificationFile)) {
    const verData = JSON.parse(fs.readFileSync(verificationFile, 'utf8'));
    const byId = new Map(Object.entries(verData.results || {}));
    let applied = 0;
    let skippedModified = 0;
    for (const cam of cameras) {
      const rec = byId.get(cam.id);
      if (!rec) {
        cam.verificationLevel = inferVerificationLevel(cam);
        continue;
      }

      // If camera URL or playbackType was modified since last verification, force fresh verification
      if (rec.sourceFingerprint && rec.sourceFingerprint !== cam.sourceFingerprint) {
        skippedModified++;
        cam.browserVerified = false;
        cam.verificationLevel = inferVerificationLevel(cam);
        continue;
      }

      applied++;
      if (rec.status) cam.status = rec.status === 'live' ? 'verified' : rec.status;
      if (rec.lastVerifiedAt) {
        cam.lastVerifiedAt = rec.lastVerifiedAt;
        cam.verifiedAt = rec.lastVerifiedAt;
      }
      if (rec.lastSuccessAt !== undefined) cam.lastSuccessAt = rec.lastSuccessAt;
      if (rec.browserVerified !== undefined) cam.browserVerified = rec.browserVerified;
      if (rec.verificationMethod) cam.verificationMethod = rec.verificationMethod;

      // Never treat legacy youtube_oembed or generic browser_embed without explicit 2.2 verificationLevel
      // as conclusive continuous live video playback: mark browserVerified=false so 2.2 verifier re-tests it
      if (
        cam.playbackType === 'embed' &&
        !rec.verificationLevel &&
        (cam.verificationMethod === 'youtube_oembed' || cam.verificationMethod === 'browser_embed')
      ) {
        cam.browserVerified = false;
        cam.verificationLevel =
          cam.verificationMethod === 'youtube_oembed' ? 'thumbnail_verified' : 'player_loaded';
      } else if (rec.verificationLevel) {
        cam.verificationLevel = rec.verificationLevel;
        // Convert non-confirmed generic embeds (e.g. player_loaded / thumbnail_verified) to external_only,
        // while keeping embed_permitted YouTube embeds playable in-page for real users with browserVerified=false
        // (so they are NEVER claimed as continuous_live_verified or LIVE VIDEO).
        if (
          cam.playbackType === 'embed' &&
          cam.status === 'verified' &&
          rec.verificationLevel !== 'continuous_live_verified' &&
          rec.verificationLevel !== 'playback_verified' &&
          rec.verificationLevel !== 'embed_permitted'
        ) {
          cam.status = 'external_only';
          cam.playbackType = 'external';
          cam.playbackUrl = cam.sourceUrl;
          cam.browserVerified = false;
        }
      } else {
        cam.verificationLevel = inferVerificationLevel(cam);
      }

      if (rec.verificationError) {
        cam.verificationError = rec.verificationError;
        if (cam.status === 'unavailable' && !cam.note) cam.note = rec.verificationError;
      } else {
        delete cam.verificationError;
      }
      if (rec.nextCheckAfter) cam.nextCheckAfter = rec.nextCheckAfter;
      if (cam.status === 'unavailable') {
        cam.browserVerified = false;
        cam.verificationLevel = 'unverified';
      } else if (cam.status === 'external_only') {
        cam.browserVerified = false;
        if (cam.playbackType !== 'external') {
          cam.playbackType = 'external';
          cam.playbackUrl = cam.sourceUrl;
        }
        if (
          cam.verificationLevel === 'continuous_live_verified' ||
          cam.verificationLevel === 'playback_verified' ||
          cam.verificationLevel === 'unverified'
        ) {
          cam.verificationLevel = 'metadata_verified';
        }
      }
    }
    console.log(
      `[verification] Applied ${applied} empirical verification records (${skippedModified} modified feeds queued for fresh check)`
    );
  }

  if (cameras.length < MIN_CAMERAS) {
    throw new Error(
      `Shrink protection triggered: built ${cameras.length} cameras, expected at least ${MIN_CAMERAS}`
    );
  }

  const summary = computeSummary(cameras, providers);

  const catalog = {
    version: '2.2.0',
    generatedAt: BUILD_TIMESTAMP,
    provenance: {
      schemaVersion: lock.schemaVersion,
      upstreamArchives: lock.archives.map((a) => ({
        id: a.id,
        repo: a.repo,
        commitSha: a.commitSha,
        sha256: a.sha256,
        license: a.license,
      })),
    },
    summary,
    cameras,
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, 'catalog.json'), `${JSON.stringify(catalog, null, 2)}\n`);
  fs.writeFileSync(path.join(OUT_DIR, 'providers.json'), `${JSON.stringify(providers, null, 2)}\n`);

  console.log(
    `[catalog:build] Generated WorldCam v${catalog.version}: ${summary.totalRegisteredCameras} total entries (${summary.totalInPagePlayable} playable in-page: ${summary.liveVideoCameras} live video + ${summary.refreshingClipCameras} refreshing clips + ${summary.periodicSnapshotCameras} periodic snapshots [${summary.staticSnapshotCameras} static + ${summary.dynamicSnapshotCameras} dynamic API], ${summary.externalLinkOnlyCameras} external_only, ${summary.knownUnavailableCameras} unavailable) across ${summary.supportedCountriesCount} countries & ${summary.supportedContinentsCount} continents (UK: ${summary.ukCoverage.totalUkRegistered} total / ${summary.ukCoverage.totalUkPlayable} playable).`
  );
}

main().catch((err) => {
  console.error('[catalog:build] Fatal error:', err);
  process.exit(1);
});
