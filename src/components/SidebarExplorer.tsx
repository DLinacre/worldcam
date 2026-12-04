'use client';

import React, { useMemo, useState } from 'react';
import {
  Clock,
  Compass,
  Filter,
  Heart,
  Image as ImageIcon,
  Navigation,
  RotateCcw,
  Sparkles,
  Trash2,
  Video,
} from 'lucide-react';
import type {
  CameraCategory,
  CameraProvider,
  CameraRecord,
  Continent,
  CoverageSummary,
  FilterState,
  PlaybackType,
  StreamDeliveryFilter,
} from '@/lib/types';
import {
  CATEGORY_LABELS,
  CONTINENTS_ORDER,
  countryFlagEmoji,
  DEFAULT_FILTERS,
  getCitiesForCountry,
  getDeliveryBadge,
  PLAYBACK_LABELS,
} from '@/lib/catalog';
import type { RecentCameraEntry } from '@/lib/storage';

export type SidebarTab = 'explore' | 'featured' | 'favourites' | 'recent';

interface SidebarExplorerProps {
  allCameras: CameraRecord[];
  filteredCameras: CameraRecord[];
  providers: CameraProvider[];
  summary: CoverageSummary;
  filters: FilterState;
  onChangeFilters: (next: FilterState) => void;
  favourites: string[];
  recentEntries: RecentCameraEntry[];
  onToggleFavourite: (id: string) => void;
  onClearRecent: () => void;
  onSelectCamera: (camera: CameraRecord) => void;
  onFlyToCamera: (camera: CameraRecord) => void;
  onFlyToCountry: (countryCode: string) => void;
  selectedCameraId: string | null;
}

const PAGE_STEP = 40;

export function SidebarExplorer({
  allCameras,
  filteredCameras,
  providers,
  summary,
  filters,
  onChangeFilters,
  favourites,
  recentEntries,
  onToggleFavourite,
  onClearRecent,
  onSelectCamera,
  onFlyToCamera,
  onFlyToCountry,
  selectedCameraId,
}: SidebarExplorerProps) {
  const [activeTab, setActiveTab] = useState<SidebarTab>('explore');
  const [showFilters, setShowFilters] = useState(true);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_STEP);

  const camerasById = useMemo(
    () => new Map(allCameras.map((c) => [c.id, c])),
    [allCameras]
  );

  const cities = useMemo(
    () => getCitiesForCountry(allCameras, filters.countryCode),
    [allCameras, filters.countryCode]
  );

  const featuredCameras = useMemo(
    () => allCameras.filter((c) => c.featured),
    [allCameras]
  );

  const favouriteCameras = useMemo(
    () => favourites.map((id) => camerasById.get(id)).filter((c): c is CameraRecord => Boolean(c)),
    [favourites, camerasById]
  );

  const recentCameras = useMemo(
    () =>
      recentEntries
        .map((r) => camerasById.get(r.id))
        .filter((c): c is CameraRecord => Boolean(c)),
    [recentEntries, camerasById]
  );

  const activeList =
    activeTab === 'featured'
      ? featuredCameras
      : activeTab === 'favourites'
      ? favouriteCameras
      : activeTab === 'recent'
      ? recentCameras
      : filteredCameras;

  const currentDelivery: StreamDeliveryFilter = filters.deliveryMode ?? 'all';
  const currentContinent = filters.continent ?? 'all';

  const hasActiveFilters =
    filters.query !== '' ||
    currentContinent !== 'all' ||
    filters.countryCode !== 'all' ||
    filters.city !== 'all' ||
    filters.category !== 'all' ||
    filters.playbackType !== 'all' ||
    currentDelivery !== 'all' ||
    filters.providerId !== 'all' ||
    filters.onlyPlayable;

  return (
    <aside
      aria-label="Camera Explorer & Filters"
      className="flex h-full w-full flex-col border-r border-slate-200 bg-white text-slate-900 dark:border-slate-800/90 dark:bg-slate-950 dark:text-slate-100"
    >
      {/* Navigation Tabs */}
      <div className="grid grid-cols-4 gap-1 border-b border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-900/70">
        <button
          type="button"
          onClick={() => {
            setActiveTab('explore');
            setVisibleLimit(PAGE_STEP);
          }}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
            activeTab === 'explore'
              ? 'bg-sky-500 text-slate-950 shadow-sm'
              : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <Compass className="h-3.5 w-3.5" />
          <span>Explore</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('featured')}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
            activeTab === 'featured'
              ? 'bg-amber-500 text-slate-950 shadow-sm'
              : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Landmarks</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('favourites')}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
            activeTab === 'favourites'
              ? 'bg-rose-500 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <Heart className="h-3.5 w-3.5" />
          <span>Saved ({favourites.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('recent')}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
            activeTab === 'recent'
              ? 'bg-emerald-500 text-slate-950 shadow-sm'
              : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          <span>Recent</span>
        </button>
      </div>

      {/* Collapsible Faceted Filter Controls (in Explore tab) */}
      {activeTab === 'explore' && (
        <div className="border-b border-slate-200 px-3 py-2.5 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <Filter className="h-3.5 w-3.5 text-sky-400" />
              <span>Filters ({filteredCameras.length.toLocaleString()} matches)</span>
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  onChangeFilters(DEFAULT_FILTERS);
                  setVisibleLimit(PAGE_STEP);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-500 hover:underline dark:text-sky-400"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>

          {showFilters && (
            <div className="mt-2.5 space-y-2 text-xs">
              {/* Live Video vs Periodic Snapshot Quick Segmented Control */}
              <div
                role="group"
                aria-label="Filter by stream delivery mode"
                className="grid grid-cols-3 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <button
                  type="button"
                  onClick={() => {
                    onChangeFilters({ ...filters, deliveryMode: 'all' });
                    setVisibleLimit(PAGE_STEP);
                  }}
                  className={`rounded-md py-1 text-[11px] font-semibold transition ${
                    currentDelivery === 'all'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  All Feeds
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangeFilters({ ...filters, deliveryMode: 'live_video' });
                    setVisibleLimit(PAGE_STEP);
                  }}
                  className={`inline-flex items-center justify-center gap-1 rounded-md py-1 text-[11px] font-semibold transition ${
                    currentDelivery === 'live_video'
                      ? 'bg-emerald-500 text-slate-950 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <Video className="h-3 w-3" />
                  <span>Live Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangeFilters({ ...filters, deliveryMode: 'snapshot' });
                    setVisibleLimit(PAGE_STEP);
                  }}
                  className={`inline-flex items-center justify-center gap-1 rounded-md py-1 text-[11px] font-semibold transition ${
                    currentDelivery === 'snapshot'
                      ? 'bg-sky-500 text-slate-950 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <ImageIcon className="h-3 w-3" />
                  <span>Snapshots</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {/* Continent Filter */}
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Continent (7)
                  </span>
                  <select
                    aria-label="Filter by continent"
                    value={currentContinent}
                    onChange={(e) => {
                      onChangeFilters({
                        ...filters,
                        continent: e.target.value as Continent | 'all',
                        countryCode: 'all',
                        city: 'all',
                      });
                      setVisibleLimit(PAGE_STEP);
                    }}
                    className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="all">All Continents</option>
                    {CONTINENTS_ORDER.map((cont) => {
                      const stat = summary.continents?.find((c) => c.continent === cont);
                      return (
                        <option key={cont} value={cont}>
                          {cont} {stat ? `(${stat.count.toLocaleString()})` : ''}
                        </option>
                      );
                    })}
                  </select>
                </label>

                {/* Country Filter */}
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Country ({summary.supportedCountriesCount})
                  </span>
                  <select
                    aria-label="Filter by country"
                    value={filters.countryCode}
                    onChange={(e) => {
                      const code = e.target.value;
                      onChangeFilters({ ...filters, countryCode: code, city: 'all' });
                      setVisibleLimit(PAGE_STEP);
                      if (code !== 'all') {
                        onFlyToCountry(code);
                      }
                    }}
                    className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="all">
                      All ({summary.totalRegisteredCameras.toLocaleString()})
                    </option>
                    {summary.countries.map((c) => (
                      <option key={c.code} value={c.code}>
                        {countryFlagEmoji(c.code)} {c.name} ({c.count.toLocaleString()})
                      </option>
                    ))}
                  </select>
                </label>

                {/* City / Region Filter */}
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    City / Region
                  </span>
                  <select
                    aria-label="Filter by city or region"
                    value={filters.city}
                    onChange={(e) => {
                      onChangeFilters({ ...filters, city: e.target.value });
                      setVisibleLimit(PAGE_STEP);
                    }}
                    className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="all">All Regions</option>
                    {cities.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Category Filter */}
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Category
                  </span>
                  <select
                    aria-label="Filter by category"
                    value={filters.category}
                    onChange={(e) => {
                      onChangeFilters({
                        ...filters,
                        category: e.target.value as CameraCategory | 'all',
                      });
                      setVisibleLimit(PAGE_STEP);
                    }}
                    className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="all">All Categories</option>
                    {(Object.keys(CATEGORY_LABELS) as CameraCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat]} ({summary.categoryCounts[cat] ?? 0})
                      </option>
                    ))}
                  </select>
                </label>

                {/* Playback Format Filter */}
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Stream Protocol
                  </span>
                  <select
                    aria-label="Filter by playback format"
                    value={filters.playbackType}
                    onChange={(e) => {
                      onChangeFilters({
                        ...filters,
                        playbackType: e.target.value as PlaybackType | 'all',
                      });
                      setVisibleLimit(PAGE_STEP);
                    }}
                    className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="all">All Protocols</option>
                    {(Object.keys(PLAYBACK_LABELS) as PlaybackType[]).map((pt) => (
                      <option key={pt} value={pt}>
                        {PLAYBACK_LABELS[pt]} ({summary.playbackTypeCounts[pt] ?? 0})
                      </option>
                    ))}
                  </select>
                </label>

                {/* Source Provider Filter */}
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Source Operator
                  </span>
                  <select
                    aria-label="Filter by source operator"
                    value={filters.providerId}
                    onChange={(e) => {
                      onChangeFilters({ ...filters, providerId: e.target.value });
                      setVisibleLimit(PAGE_STEP);
                    }}
                    className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="all">All Operators ({providers.length})</option>
                    {providers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Availability Toggle */}
                <label className="col-span-2 mt-0.5 flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-900/60">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                    In-page playable feeds only
                  </span>
                  <input
                    type="checkbox"
                    checked={filters.onlyPlayable}
                    onChange={(e) =>
                      onChangeFilters({ ...filters, onlyPlayable: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-600 accent-emerald-500"
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Recent Tab Clear Header */}
      {activeTab === 'recent' && recentCameras.length > 0 && (
        <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 text-xs dark:border-slate-800">
          <span className="text-slate-500 dark:text-slate-400">
            Last {recentCameras.length} viewed cameras
          </span>
          <button
            type="button"
            onClick={onClearRecent}
            className="inline-flex items-center gap-1 text-rose-500 hover:underline dark:text-rose-400"
          >
            <Trash2 className="h-3 w-3" />
            Clear history
          </button>
        </div>
      )}

      {/* Scrollable Camera Card List */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
        {activeList.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-slate-500 dark:text-slate-400">
            <p className="font-medium">
              {activeTab === 'favourites'
                ? 'No saved favourite cameras yet.'
                : activeTab === 'recent'
                ? 'No recently viewed cameras yet.'
                : 'No cameras match your active filters.'}
            </p>
            {activeTab === 'favourites' && (
              <p className="mt-1 max-w-[220px] text-[11px]">
                Click the heart icon on any camera to bookmark it locally in your browser.
              </p>
            )}
          </div>
        ) : (
          <>
            {activeList.slice(0, visibleLimit).map((cam) => {
              const isFav = favourites.includes(cam.id);
              const isSelected = selectedCameraId === cam.id;
              const badge = getDeliveryBadge(cam);
              return (
                <div
                  key={cam.id}
                  className={`group rounded-xl border p-2.5 transition ${
                    isSelected
                      ? 'border-sky-500 bg-sky-500/10'
                      : 'border-slate-200 bg-slate-50/70 hover:border-sky-500/50 dark:border-slate-800/90 dark:bg-slate-900/70 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectCamera(cam)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            cam.status === 'unavailable'
                              ? 'bg-rose-400'
                              : cam.status === 'external_only'
                              ? 'bg-slate-400'
                              : badge.isLiveVideo
                              ? 'bg-emerald-400'
                              : 'bg-sky-400'
                          }`}
                        />
                        <h3 className="truncate text-xs font-semibold text-slate-900 group-hover:text-sky-600 dark:text-slate-100 dark:group-hover:text-sky-300">
                          {cam.name}
                        </h3>
                      </div>

                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{countryFlagEmoji(cam.countryCode)}</span>
                        <span className="truncate">
                          {cam.city}, {cam.country}
                        </span>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onFlyToCamera(cam)}
                        title="Fly to location on 3D Globe"
                        aria-label={`Fly to ${cam.name}`}
                        className="rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-sky-500 dark:hover:bg-slate-800 dark:hover:text-sky-400"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFavourite(cam.id)}
                        aria-label={
                          isFav
                            ? `Remove ${cam.name} from favourites`
                            : `Save ${cam.name} to favourites`
                        }
                        className="rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-rose-500 dark:hover:bg-slate-800"
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${
                            isFav ? 'fill-rose-500 text-rose-500' : ''
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[10px]">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded px-1.5 py-0.5 font-semibold ${
                          badge.isLiveVideo
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                        }`}
                      >
                        {badge.shortLabel}
                      </span>
                      <span className="rounded bg-slate-200/60 px-1.5 py-0.5 text-slate-600 dark:bg-slate-800/70 dark:text-slate-400">
                        {CATEGORY_LABELS[cam.category]}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectCamera(cam)}
                      className="font-semibold text-sky-600 hover:underline dark:text-sky-400"
                    >
                      {cam.playbackType === 'external' ? 'Source ↗' : 'Watch →'}
                    </button>
                  </div>
                </div>
              );
            })}

            {activeList.length > visibleLimit && (
              <button
                type="button"
                onClick={() => setVisibleLimit((n) => n + PAGE_STEP)}
                className="w-full rounded-xl border border-slate-300 bg-slate-100 py-2 text-xs font-semibold text-slate-700 transition hover:border-sky-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              >
                Load More ({(activeList.length - visibleLimit).toLocaleString()} remaining)
              </button>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
