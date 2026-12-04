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

interface LiveWallViewProps {
  cameras: CameraRecord[];
  favourites: string[];
  isOnline: boolean;
  onSelectCamera: (camera: CameraRecord) => void;
}

type WallPoolMode = 'featured' | 'live_video' | 'filtered' | 'favourites';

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
  const [inViewport, setInViewport] = useState(
    () => typeof IntersectionObserver === 'undefined'
  );
  const [useFallback, setUseFallback] = useState(false);
  const [failed, setFailed] = useState(false);
  const [localNonce, setLocalNonce] = useState(0);

  useEffect(() => {
    const node = tileRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInViewport(true);
        }
      },
      { rootMargin: '120px' }
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, []);

  const effectiveTick = refreshTick + localNonce;
  const badge = getDeliveryBadge(cam);
  const imgSrc = useFallback && cam.fallbackUrl ? cam.fallbackUrl : cam.playbackUrl;

  return (
    <div
      ref={tileRef}
      className="group relative flex min-h-[220px] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-black"
    >
      <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-black">
        <span
          className={`pointer-events-none absolute left-2.5 top-2.5 z-10 rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wider backdrop-blur-md ${
            badge.badgeKind === 'live_video'
              ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/40'
              : badge.badgeKind === 'refreshing_clip'
              ? 'bg-purple-500/25 text-purple-200 ring-1 ring-purple-400/40'
              : 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/40'
          }`}
        >
          {badge.shortLabel}
        </span>

        {!inViewport ? (
          <div className="text-xs text-slate-500">Preparing live feed…</div>
        ) : failed ? (
          <div className="flex flex-col items-center gap-2 p-4 text-center text-xs text-slate-400">
            <AlertTriangle className="h-5 w-5 text-amber-400" />
            <span>Feed temporarily unreachable</span>
            <button
              type="button"
              onClick={() => {
                setFailed(false);
                setUseFallback(false);
                setLocalNonce((n) => n + 1);
              }}
              className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-white hover:bg-slate-700"
            >
              Retry Tile
            </button>
          </div>
        ) : cam.playbackType === 'mp4' && !useFallback && cam.playbackUrl ? (
          <video
            key={`${cam.id}-${effectiveTick}`}
            src={appendCacheBuster(cam.playbackUrl, effectiveTick)}
            poster={cam.fallbackUrl || cam.previewUrl || undefined}
            autoPlay
            loop
            muted
            playsInline
            onError={() => {
              if (cam.fallbackUrl) {
                setUseFallback(true);
              } else {
                setFailed(true);
              }
            }}
            className="h-full max-h-[36vh] w-full object-contain"
          />
        ) : imgSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={`${cam.id}-${effectiveTick}-${useFallback ? 'fb' : 'pri'}`}
            src={cam.playbackType === 'mjpeg' ? imgSrc : appendCacheBuster(imgSrc, effectiveTick)}
            alt={cam.name}
            onError={() => {
              if (!useFallback && cam.fallbackUrl && cam.fallbackUrl !== cam.playbackUrl) {
                setUseFallback(true);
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
          <div className="truncate text-[11px] text-slate-400">
            {countryFlagEmoji(cam.countryCode)} {cam.city}, {cam.country}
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
  favourites,
  isOnline,
  onSelectCamera,
}: LiveWallViewProps) {
  const [sourceMode, setSourceMode] = useState<WallPoolMode>('featured');
  const [offset, setOffset] = useState(0);
  const [refreshTick, setRefreshTick] = useState(0);

  const pool = useMemo(() => {
    const playable = cameras.filter(
      (c) =>
        isDirectlyPlayable(c) &&
        !c.dynamicResolver &&
        (c.playbackType === 'image' || c.playbackType === 'mp4' || c.playbackType === 'mjpeg')
    );

    if (sourceMode === 'favourites') {
      const favs = playable.filter((c) => favourites.includes(c.id));
      if (favs.length > 0) return favs;
    }
    if (sourceMode === 'live_video') {
      const vids = playable.filter(
        (c) => c.playbackType === 'mp4' || c.playbackType === 'mjpeg'
      );
      if (vids.length > 0) return vids;
    }
    if (sourceMode === 'featured') {
      const feat = playable.filter((c) => c.featured);
      if (feat.length >= 4) return feat;
    }
    return playable;
  }, [cameras, favourites, sourceMode]);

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
            Watch 4 simultaneous public open-data feeds side-by-side — lazy-mounted with automatic fallback.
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
            <option value="live_video">Refreshing Video Clips & MJPEG</option>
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
