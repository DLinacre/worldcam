'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Maximize2, RefreshCw, Shuffle, WifiOff } from 'lucide-react';
import type { CameraRecord } from '@/lib/types';
import {
  countryFlagEmoji,
  getDeliveryBadge,
  isDirectlyPlayable,
} from '@/lib/catalog';
import { appendCacheBuster } from '@/lib/dynamic-resolvers';
import {
  computeNextRefreshDelayMs,
  formatRefreshTimestampUtc,
} from '@/lib/media-refresh';

interface LiveWallViewProps {
  cameras: CameraRecord[];
  allCameras?: CameraRecord[];
  favourites: string[];
  isOnline: boolean;
  onSelectCamera: (camera: CameraRecord) => void;
}

type WallPoolMode = 'featured' | 'live_video' | 'filtered' | 'favourites';

function safeReloadTileVideo(video: HTMLVideoElement | null, src: string): void {
  if (!video) return;
  try {
    video.src = src;
    if (typeof video.load === 'function') video.load();
    if (typeof video.play === 'function') {
      const p = video.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  } catch {
    // Ignore jsdom / detached media errors
  }
}

function releaseTileVideo(video: HTMLVideoElement | null): void {
  if (!video) return;
  try {
    video.pause();
    video.removeAttribute('src');
    video.load();
  } catch {
    // Ignore detached cleanup errors
  }
}

function LiveWallTile({
  cam,
  refreshTick,
  onSelectCamera,
}: {
  cam: CameraRecord;
  refreshTick: number;
  onSelectCamera: (c: CameraRecord) => void;
}) {
  const tileRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastGoodMp4UrlRef = useRef<string | null>(null);
  const recoveringMp4Ref = useRef<boolean>(false);

  const [inViewport, setInViewport] = useState(
    () => typeof IntersectionObserver === 'undefined'
  );
  const [pageVisible, setPageVisible] = useState(true);
  const [useFallback, setUseFallback] = useState(false);
  const [failed, setFailed] = useState(false);
  const [localNonce, setLocalNonce] = useState(0);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [consecutiveFailures, setConsecutiveFailures] = useState(0);
  const [isStale, setIsStale] = useState(false);
  const [verifiedSnapshotSrc, setVerifiedSnapshotSrc] = useState<string | null>(null);

  // Bidirectional IntersectionObserver so off-screen tiles release decoders on mobile & desktop
  useEffect(() => {
    const node = tileRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setInViewport(entry.isIntersecting);
      },
      { rootMargin: '120px', threshold: 0.05 }
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, []);

  // Pause backgrounded tabs
  useEffect(() => {
    const syncVisibility = () => {
      setPageVisible(document.visibilityState !== 'hidden');
    };
    syncVisibility();
    document.addEventListener('visibilitychange', syncVisibility);
    return () => document.removeEventListener('visibilitychange', syncVisibility);
  }, []);

  const effectiveTick = refreshTick + localNonce;
  const activeMedia = inViewport && pageVisible;
  const badge = getDeliveryBadge(cam);

  const supportsTimedClipRefresh =
    cam.playbackType === 'mp4' &&
    !useFallback &&
    typeof cam.refreshSeconds === 'number' &&
    cam.refreshSeconds > 0;
  const isSnapshotTile =
    cam.playbackType === 'image' || (useFallback && Boolean(cam.fallbackUrl));
  const supportsAutoRefresh =
    supportsTimedClipRefresh ||
    (isSnapshotTile && Boolean(cam.refreshSeconds || useFallback));

  const nextDelayMs = useMemo(
    () =>
      computeNextRefreshDelayMs(
        cam.refreshSeconds,
        consecutiveFailures,
        cam.playbackType === 'mp4' ? 300 : 60
      ),
    [cam.playbackType, cam.refreshSeconds, consecutiveFailures]
  );

  const targetMp4Url = useMemo(() => {
    if (cam.playbackType !== 'mp4' || useFallback || !cam.playbackUrl) return null;
    return appendCacheBuster(cam.playbackUrl, effectiveTick);
  }, [cam.playbackType, cam.playbackUrl, effectiveTick, useFallback]);

  // Safe MP4 reload without remounting DOM + clean decoder release when scrolled away or unmounted
  useEffect(() => {
    const video = videoRef.current;
    if (!activeMedia || cam.playbackType !== 'mp4' || useFallback || !targetMp4Url) {
      if (cam.playbackType === 'mp4') {
        releaseTileVideo(video);
      }
      return;
    }
    if (!video) return;
    recoveringMp4Ref.current = false;
    safeReloadTileVideo(video, targetMp4Url);
  }, [activeMedia, cam.id, cam.playbackType, targetMp4Url, useFallback]);

  useEffect(() => {
    const video = videoRef.current;
    return () => {
      releaseTileVideo(video);
    };
  }, [cam.id]);

  // Preload subsequent snapshot refreshes offscreen so failed refreshes keep last valid frame
  const rawImgBase =
    useFallback && cam.fallbackUrl ? cam.fallbackUrl : cam.playbackUrl;
  const candidateImgUrl = useMemo(() => {
    if (!rawImgBase) return null;
    return cam.playbackType === 'mjpeg' && !useFallback
      ? appendCacheBuster(rawImgBase, effectiveTick)
      : appendCacheBuster(rawImgBase, effectiveTick);
  }, [cam.playbackType, effectiveTick, rawImgBase, useFallback]);

  useEffect(() => {
    if (!activeMedia || !isSnapshotTile || !candidateImgUrl) return;
    if (effectiveTick === 0 || !verifiedSnapshotSrc) {
      return;
    }

    let cancelled = false;
    const probe = new Image();
    probe.referrerPolicy = 'no-referrer';
    probe.onload = () => {
      if (cancelled) return;
      if (probe.naturalWidth > 0) {
        setVerifiedSnapshotSrc(candidateImgUrl);
        setFailed(false);
        setIsStale(false);
        setConsecutiveFailures(0);
        setLastUpdatedAt(Date.now());
      } else {
        setConsecutiveFailures((n) => n + 1);
        setIsStale(true);
      }
    };
    probe.onerror = () => {
      if (cancelled) return;
      setConsecutiveFailures((n) => n + 1);
      setIsStale(true);
    };
    probe.src = candidateImgUrl;

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMedia, cam.id, candidateImgUrl, effectiveTick, isSnapshotTile]);

  // Scheduled auto-refresh timer with exponential backoff while visible
  useEffect(() => {
    if (!activeMedia || !supportsAutoRefresh || (failed && lastUpdatedAt === null)) {
      return;
    }
    const timer = window.setTimeout(() => {
      setLocalNonce(Date.now());
    }, nextDelayMs);
    return () => window.clearTimeout(timer);
  }, [activeMedia, failed, lastUpdatedAt, nextDelayMs, supportsAutoRefresh]);

  const renderedImgSrc =
    cam.playbackType === 'mjpeg' && !useFallback
      ? candidateImgUrl
      : verifiedSnapshotSrc || candidateImgUrl;

  return (
    <div
      ref={tileRef}
      data-testid={`wall-tile-${cam.id}`}
      className="group relative flex min-h-[220px] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-black"
    >
      <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-black">
        <div className="pointer-events-none absolute left-2.5 top-2.5 z-10 flex items-center gap-1.5">
          <span
            className={`rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wider backdrop-blur-md ${
              badge.badgeKind === 'live_video'
                ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/40'
                : badge.badgeKind === 'refreshing_clip'
                ? 'bg-purple-500/25 text-purple-200 ring-1 ring-purple-400/40'
                : 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/40'
            }`}
          >
            {badge.shortLabel}
          </span>

          {isStale && (
            <span
              data-testid="wall-tile-stale"
              className="inline-flex items-center gap-1 rounded-md bg-amber-950/90 px-2 py-0.5 text-[10px] font-semibold text-amber-200 ring-1 ring-amber-500/40 backdrop-blur-md"
            >
              <AlertTriangle className="h-3 w-3 text-amber-400" />
              Stale
            </span>
          )}
        </div>

        {/* Per-tile manual refresh button */}
        {supportsAutoRefresh && (
          <button
            type="button"
            onClick={() => {
              setIsStale(false);
              setConsecutiveFailures(0);
              setLocalNonce(Date.now());
            }}
            aria-label={`Refresh ${cam.name}`}
            title="Refresh tile now"
            className="absolute right-2.5 top-2.5 z-10 rounded-lg border border-slate-700/80 bg-slate-950/80 p-1.5 text-sky-300 opacity-100 backdrop-blur-md transition hover:bg-slate-800 sm:opacity-0 sm:group-hover:opacity-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        )}

        {!activeMedia ? (
          <div className="text-xs text-slate-500">Paused off-screen…</div>
        ) : failed ? (
          <div className="flex flex-col items-center gap-2 p-4 text-center text-xs text-slate-400">
            <AlertTriangle className="h-5 w-5 text-amber-400" />
            <span>Feed temporarily unreachable</span>
            <button
              type="button"
              onClick={() => {
                setFailed(false);
                setUseFallback(false);
                setLocalNonce(Date.now());
              }}
              className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-white hover:bg-slate-700"
            >
              Retry Tile
            </button>
          </div>
        ) : cam.playbackType === 'mp4' && !useFallback && cam.playbackUrl ? (
          <video
            ref={videoRef}
            poster={cam.fallbackUrl || cam.previewUrl || undefined}
            autoPlay
            loop
            muted
            playsInline
            onLoadedData={() => {
              if (recoveringMp4Ref.current) {
                recoveringMp4Ref.current = false;
                return;
              }
              lastGoodMp4UrlRef.current =
                videoRef.current?.currentSrc || targetMp4Url;
              setFailed(false);
              setIsStale(false);
              setConsecutiveFailures(0);
              setLastUpdatedAt(Date.now());
            }}
            onError={() => {
              if (
                lastGoodMp4UrlRef.current &&
                videoRef.current &&
                !recoveringMp4Ref.current
              ) {
                recoveringMp4Ref.current = true;
                setConsecutiveFailures((n) => n + 1);
                setIsStale(true);
                safeReloadTileVideo(videoRef.current, lastGoodMp4UrlRef.current);
                return;
              }
              if (cam.fallbackUrl) {
                setUseFallback(true);
              } else {
                setFailed(true);
              }
            }}
            className="h-full max-h-[36vh] w-full object-contain"
          />
        ) : renderedImgSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={renderedImgSrc}
            alt={cam.name}
            onLoad={(e) => {
              if (e.currentTarget.naturalWidth > 0) {
                setFailed(false);
                if (isSnapshotTile) {
                  setVerifiedSnapshotSrc(
                    e.currentTarget.currentSrc || renderedImgSrc
                  );
                }
                setLastUpdatedAt((prev) => prev ?? Date.now());
              } else if (!lastUpdatedAt) {
                setFailed(true);
              }
            }}
            onError={() => {
              if (
                !useFallback &&
                cam.fallbackUrl &&
                cam.fallbackUrl !== cam.playbackUrl
              ) {
                setUseFallback(true);
                setVerifiedSnapshotSrc(null);
              } else if (lastUpdatedAt) {
                setConsecutiveFailures((n) => n + 1);
                setIsStale(true);
              } else {
                setFailed(true);
              }
            }}
            className="h-full max-h-[36vh] w-full object-contain"
          />
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 bg-slate-900/95 px-3 py-2 text-xs">
        <div className="min-w-0">
          <div className="truncate font-semibold text-white">{cam.name}</div>
          <div className="flex flex-wrap items-center gap-x-2 truncate text-[11px] text-slate-400">
            <span>
              {countryFlagEmoji(cam.countryCode)} {cam.city}, {cam.country}
            </span>
            {lastUpdatedAt && supportsAutoRefresh && (
              <span
                data-testid="wall-tile-updated"
                className="font-mono text-[10px] text-sky-400"
              >
                {formatRefreshTimestampUtc(lastUpdatedAt)}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onSelectCamera(cam)}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-sky-300 hover:bg-slate-700"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          Expand
        </button>
      </div>
    </div>
  );
}

export function LiveWallView({
  cameras,
  allCameras,
  favourites,
  isOnline,
  onSelectCamera,
}: LiveWallViewProps) {
  const globalCameras = allCameras ?? cameras;
  const [sourceMode, setSourceMode] = useState<WallPoolMode>('featured');
  const [offset, setOffset] = useState(0);
  const [refreshTick, setRefreshTick] = useState(0);

  const pool = useMemo(() => {
    const isWallCompatible = (c: CameraRecord) =>
      isDirectlyPlayable(c) &&
      !c.dynamicResolver &&
      (c.playbackType === 'image' ||
        c.playbackType === 'mp4' ||
        c.playbackType === 'mjpeg');

    const playableGlobal = globalCameras.filter(isWallCompatible);
    const playableFiltered = cameras.filter(isWallCompatible);

    if (sourceMode === 'favourites') {
      const favs = playableGlobal.filter((c) => favourites.includes(c.id));
      if (favs.length > 0) return favs;
    }
    if (sourceMode === 'live_video') {
      const vids = playableFiltered.filter(
        (c) => c.playbackType === 'mp4' || c.playbackType === 'mjpeg'
      );
      if (vids.length > 0) return vids;
      const globalVids = playableGlobal.filter(
        (c) => c.playbackType === 'mp4' || c.playbackType === 'mjpeg'
      );
      if (globalVids.length > 0) return globalVids;
    }
    if (sourceMode === 'featured') {
      const feat = playableGlobal.filter((c) => c.featured);
      if (feat.length >= 4) return feat;
    }
    return playableFiltered.length > 0 ? playableFiltered : playableGlobal;
  }, [cameras, favourites, globalCameras, sourceMode]);

  const activeTiles = useMemo(() => {
    if (pool.length === 0) return [];
    const out: CameraRecord[] = [];
    for (let i = 0; i < Math.min(4, pool.length); i++) {
      out.push(pool[(offset + i) % pool.length]);
    }
    return out;
  }, [offset, pool]);

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto bg-slate-950 p-4 text-slate-100 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold sm:text-lg">Multi-Camera Live Wall</h2>
          <p className="text-xs text-slate-400">
            Watch 4 simultaneous public open-data feeds side-by-side — lazy-mounted with timed auto-refresh &amp; decoder cleanup.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label="Live Wall camera pool"
            value={sourceMode}
            onChange={(e) => {
              setSourceMode(e.target.value as WallPoolMode);
              setOffset(0);
            }}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="featured">Featured World Landmarks</option>
            <option value="live_video">Refreshing Video Clips &amp; MJPEG</option>
            <option value="filtered">Current Filtered Results</option>
            <option value="favourites">Saved Favourites ({favourites.length})</option>
          </select>

          <button
            type="button"
            onClick={() => setOffset((n) => n + 4)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-medium hover:border-sky-500"
          >
            <Shuffle className="h-3.5 w-3.5 text-sky-400" />
            Rotate 4 Feeds
          </button>

          <button
            type="button"
            onClick={() => setRefreshTick(Date.now())}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-sky-400"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh All
          </button>
        </div>
      </div>

      {!isOnline ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/50 p-8 text-center">
          <WifiOff className="mb-3 h-10 w-10 text-amber-400" />
          <h3 className="text-base font-semibold">Live Wall Paused While Offline</h3>
          <p className="mt-1 max-w-md text-xs text-slate-400">
            Live feeds require an internet connection. WorldCam never displays cached or simulated frames as live video.
          </p>
        </div>
      ) : (
        <div className="grid flex-1 gap-3 md:grid-cols-2">
          {activeTiles.map((cam) => (
            <LiveWallTile
              key={cam.id}
              cam={cam}
              refreshTick={refreshTick}
              onSelectCamera={onSelectCamera}
            />
          ))}
        </div>
      )}
    </div>
  );
}
