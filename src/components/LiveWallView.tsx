'use client';

import React, { useMemo, useState } from 'react';
import { Maximize2, RefreshCw, Shuffle, WifiOff } from 'lucide-react';
import type { CameraRecord } from '@/lib/types';
import { countryFlagEmoji, isDirectlyPlayable } from '@/lib/catalog';
import { appendCacheBuster } from '@/lib/dynamic-resolvers';

interface LiveWallViewProps {
  cameras: CameraRecord[];
  favourites: string[];
  isOnline: boolean;
  onSelectCamera: (camera: CameraRecord) => void;
}

export function LiveWallView({
  cameras,
  favourites,
  isOnline,
  onSelectCamera,
}: LiveWallViewProps) {
  const [sourceMode, setSourceMode] = useState<'featured' | 'favourites' | 'filtered'>('featured');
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
            Watch 4 simultaneous public open-data feeds side-by-side — 100% free, zero time limits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label="Live Wall camera pool"
            value={sourceMode}
            onChange={(e) => {
              setSourceMode(e.target.value as 'featured' | 'favourites' | 'filtered');
              setOffset(0);
            }}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="featured">Featured World Landmarks</option>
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
            <div
              key={cam.id}
              className="group relative flex min-h-[220px] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-black"
            >
              <div className="flex flex-1 items-center justify-center overflow-hidden bg-black">
                {cam.playbackType === 'mp4' && cam.playbackUrl ? (
                  <video
                    key={`${cam.id}-${refreshTick}`}
                    src={appendCacheBuster(cam.playbackUrl, refreshTick)}
                    poster={cam.fallbackUrl || undefined}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="h-full max-h-[36vh] w-full object-contain"
                  />
                ) : cam.playbackUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={`${cam.id}-${refreshTick}`}
                    src={appendCacheBuster(cam.playbackUrl, refreshTick)}
                    alt={cam.name}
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
          ))}
        </div>
      )}
    </div>
  );
}
