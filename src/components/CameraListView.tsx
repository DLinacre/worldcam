'use client';

import React, { useMemo, useState } from 'react';
import { ExternalLink, Globe2, Heart, Play, ShieldCheck } from 'lucide-react';
import type { CameraProvider, CameraRecord } from '@/lib/types';
import { CATEGORY_LABELS, countryFlagEmoji, PLAYBACK_LABELS } from '@/lib/catalog';

interface CameraListViewProps {
  cameras: CameraRecord[];
  providersById: Map<string, CameraProvider>;
  favourites: string[];
  onToggleFavourite: (id: string) => void;
  onSelectCamera: (camera: CameraRecord) => void;
  onFlyToOnGlobe: (camera: CameraRecord) => void;
}

type SortKey = 'featured' | 'name' | 'country';

export function CameraListView({
  cameras,
  providersById,
  favourites,
  onToggleFavourite,
  onSelectCamera,
  onFlyToOnGlobe,
}: CameraListViewProps) {
  const [sortBy, setSortBy] = useState<SortKey>('featured');
  const [limit, setLimit] = useState(60);

  const sorted = useMemo(() => {
    const copy = [...cameras];
    if (sortBy === 'name') {
      copy.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === 'country') {
      copy.sort((a, b) => a.country.localeCompare(b.country) || a.name.localeCompare(b.name));
    } else {
      copy.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || a.country.localeCompare(b.country));
    }
    return copy;
  }, [cameras, sortBy]);

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto bg-slate-50 p-4 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Global Camera Directory</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Showing {Math.min(limit, sorted.length).toLocaleString()} of{' '}
            {sorted.length.toLocaleString()} matching verified public cameras
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500 dark:text-slate-400">Sort by:</span>
          <select
            aria-label="Sort cameras"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="featured">Featured Landmarks First</option>
            <option value="country">Country (A–Z)</option>
            <option value="name">Camera Name (A–Z)</option>
          </select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {sorted.slice(0, limit).map((cam) => {
          const prov = providersById.get(cam.providerId);
          const isFav = favourites.includes(cam.id);

          return (
            <article
              key={cam.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-sky-500/60 dark:border-slate-800 dark:bg-slate-900/80"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        cam.status === 'unavailable'
                          ? 'bg-rose-500/15 text-rose-400'
                          : cam.status === 'external_only'
                          ? 'bg-slate-500/15 text-slate-400'
                          : cam.playbackType === 'image'
                          ? 'bg-sky-500/15 text-sky-500 dark:text-sky-300'
                          : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                      }`}
                    >
                      {PLAYBACK_LABELS[cam.playbackType]}
                    </span>
                    {cam.browserVerified && (
                      <span
                        title="Empirically verified in headless Chromium"
                        className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-300"
                      >
                        <ShieldCheck className="h-3 w-3" />
                        Verified
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleFavourite(cam.id)}
                    aria-label={isFav ? 'Remove favourite' : 'Save favourite'}
                    className="rounded-lg p-1 text-slate-400 hover:text-rose-500"
                  >
                    <Heart className={`h-4 w-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                  </button>
                </div>

                <h3 className="mt-2 line-clamp-2 text-sm font-semibold">{cam.name}</h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {countryFlagEmoji(cam.countryCode)} {cam.city} · {cam.country}
                </p>
                <p className="mt-1 font-mono text-[11px] text-slate-400">
                  {cam.lat.toFixed(4)}°, {cam.lon.toFixed(4)}° · {CATEGORY_LABELS[cam.category]}
                </p>
                {prov && (
                  <p className="mt-2 truncate text-[11px] text-slate-500 dark:text-slate-400">
                    Source: {prov.operator}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                <button
                  type="button"
                  onClick={() => onSelectCamera(cam)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
                >
                  <Play className="h-3.5 w-3.5" />
                  {cam.playbackType === 'external' ? 'Inspect Source' : 'Open Feed'}
                </button>
                <button
                  type="button"
                  onClick={() => onFlyToOnGlobe(cam)}
                  title="Locate on 3D Globe"
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-2.5 py-2 text-xs font-medium hover:border-sky-500 dark:border-slate-700"
                >
                  <Globe2 className="h-3.5 w-3.5 text-sky-400" />
                </button>
                <a
                  href={cam.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Official source website"
                  className="inline-flex items-center rounded-xl border border-slate-300 px-2.5 py-2 text-xs hover:border-sky-500 dark:border-slate-700"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                </a>
              </div>
            </article>
          );
        })}
      </div>

      {sorted.length > limit && (
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={() => setLimit((n) => n + 60)}
            className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold shadow-sm hover:border-sky-500 dark:border-slate-700 dark:bg-slate-900"
          >
            Load 60 More Cameras ({(sorted.length - limit).toLocaleString()} remaining)
          </button>
        </div>
      )}
    </div>
  );
}
