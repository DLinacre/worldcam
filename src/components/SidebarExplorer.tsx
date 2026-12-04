'use client';

import React, { useMemo, useState } from 'react';
import {
  Clock,
  Compass,
  Film,
  Filter,
  Heart,
  Image as ImageIcon,
  MapPin,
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
  UkNation,
} from '@/lib/types';
import {
  BARNSLEY_CENTER,
  CATEGORY_LABELS,
  CONTINENTS_ORDER,
  countryFlagEmoji,
  DEFAULT_FILTERS,
  findNearestCameras,
  formatDistanceKm,
  getCitiesForCountry,
  getDeliveryBadge,
  haversineKm,
  isDirectlyPlayable,
  PLAYBACK_LABELS,
  RADIUS_OPTIONS_KM,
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

function badgeClasses(kind: ReturnType<typeof getDeliveryBadge>['badgeKind']): string {
  switch (kind) {
    case 'live_video':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
    case 'refreshing_clip':
      return 'bg-purple-500/15 text-purple-700 dark:text-purple-300';
    case 'snapshot':
      return 'bg-sky-500/15 text-sky-700 dark:text-sky-300';
    case 'external':
      return 'bg-slate-500/15 text-slate-600 dark:text-slate-300';
    case 'offline':
    default:
      return 'bg-rose-500/15 text-rose-600 dark:text-rose-300';
  }
}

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

  const originLat = filters.nearbyLat ?? BARNSLEY_CENTER.lat;
  const originLon = filters.nearbyLon ?? BARNSLEY_CENTER.lon;
  const originLabel = filters.nearbyLabel ?? BARNSLEY_CENTER.name;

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

  // Nearest verified playable alternatives whenever active filters return 0 matches
  const nearestPlayableAlternatives = useMemo(() => {
    if (filteredCameras.length > 0 || allCameras.length === 0) return [];
    const playablePool = allCameras.filter(isDirectlyPlayable);
    return findNearestCameras(playablePool, originLat, originLon, 3, 20000);
  }, [allCameras, filteredCameras.length, originLat, originLon]);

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
  const currentUkNation = filters.ukNation ?? 'all';
  const currentUkAreaValue =
    filters.ukSubRegion && filters.ukSubRegion !== 'all'
      ? `sub:${filters.ukSubRegion}`
      : filters.ukRegion && filters.ukRegion !== 'all'
      ? `reg:${filters.ukRegion}`
      : 'all';

  const hasActiveFilters =
    filters.query !== '' ||
    currentContinent !== 'all' ||
    filters.countryCode !== 'all' ||
    currentUkNation !== 'all' ||
    (filters.ukRegion && filters.ukRegion !== 'all') ||
    (filters.ukSubRegion && filters.ukSubRegion !== 'all') ||
    filters.city !== 'all' ||
    filters.category !== 'all' ||
    filters.playbackType !== 'all' ||
    currentDelivery !== 'all' ||
    filters.providerId !== 'all' ||
    Boolean(filters.radiusKm) ||
    Boolean(filters.sortByNearest) ||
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
                  onChangeFilters({
                    ...DEFAULT_FILTERS,
                    nearbyLat: originLat,
                    nearbyLon: originLon,
                    nearbyLabel: originLabel,
                  });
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
              {/* 4-Way Delivery Mode Segmented Control */}
              <div
                role="group"
                aria-label="Filter by stream delivery mode"
                className="grid grid-cols-4 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <button
                  type="button"
                  onClick={() => {
                    onChangeFilters({ ...filters, deliveryMode: 'all' });
                    setVisibleLimit(PAGE_STEP);
                  }}
                  className={`rounded-md py-1 text-[10px] font-semibold transition ${
                    currentDelivery === 'all'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangeFilters({ ...filters, deliveryMode: 'live_video' });
                    setVisibleLimit(PAGE_STEP);
                  }}
                  className={`inline-flex items-center justify-center gap-0.5 rounded-md py-1 text-[10px] font-semibold transition ${
                    currentDelivery === 'live_video'
                      ? 'bg-emerald-500 text-slate-950 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <Video className="h-3 w-3" />
                  <span>Live</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangeFilters({ ...filters, deliveryMode: 'refreshing_clip' });
                    setVisibleLimit(PAGE_STEP);
                  }}
                  className={`inline-flex items-center justify-center gap-0.5 rounded-md py-1 text-[10px] font-semibold transition ${
                    currentDelivery === 'refreshing_clip'
                      ? 'bg-purple-500 text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <Film className="h-3 w-3" />
                  <span>Clips</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangeFilters({ ...filters, deliveryMode: 'snapshot' });
                    setVisibleLimit(PAGE_STEP);
                  }}
                  className={`inline-flex items-center justify-center gap-0.5 rounded-md py-1 text-[10px] font-semibold transition ${
                    currentDelivery === 'snapshot'
                      ? 'bg-sky-500 text-slate-950 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <ImageIcon className="h-3 w-3" />
                  <span>Stills</span>
                </button>
              </div>

              {/* Nearby Radius Filter & Nearest Sort (Anchored to Barnsley or My Location) */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-900/60">
                <div className="flex items-center justify-between gap-1 text-[11px]">
                  <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
                    <MapPin className="h-3 w-3 text-emerald-500" />
                    Nearby {originLabel}
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    <input
                      type="checkbox"
                      checked={Boolean(filters.sortByNearest || filters.radiusKm)}
                      onChange={(e) =>
                        onChangeFilters({ ...filters, sortByNearest: e.target.checked })
                      }
                      className="h-3.5 w-3.5 rounded accent-emerald-500"
                    />
                    Nearest first
                  </label>
                </div>

                <div className="mt-1.5 flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onChangeFilters({ ...filters, radiusKm: null });
                      setVisibleLimit(PAGE_STEP);
                    }}
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold transition ${
                      !filters.radiusKm
                        ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-950'
                        : 'border border-slate-300 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    Any Distance
                  </button>
                  {RADIUS_OPTIONS_KM.map((km) => (
                    <button
                      key={km}
                      type="button"
                      data-testid={`radius-${km}km`}
                      onClick={() => {
                        onChangeFilters({
                          ...filters,
                          radiusKm: km,
                          sortByNearest: true,
                        });
                        setVisibleLimit(PAGE_STEP);
                      }}
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold transition ${
                        filters.radiusKm === km
                          ? 'bg-emerald-500 text-slate-950 shadow-sm'
                          : 'border border-slate-300 bg-white text-slate-600 hover:border-emerald-500/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      ≤ {km} km
                    </button>
                  ))}
                </div>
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
                        ukNation: 'all',
                        ukRegion: 'all',
                        ukSubRegion: 'all',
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
                      onChangeFilters({
                        ...filters,
                        countryCode: code,
                        ukNation: 'all',
                        ukRegion: 'all',
                        ukSubRegion: 'all',
                        city: 'all',
                      });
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

                {/* UK Nation & Yorkshire / English Region Sub-Filters (shown when UK selected) */}
                {filters.countryCode === 'GB' && (
                  <>
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        UK Nation
                      </span>
                      <select
                        aria-label="Filter by UK nation"
                        value={currentUkNation}
                        onChange={(e) => {
                          onChangeFilters({
                            ...filters,
                            ukNation: e.target.value as UkNation | 'all',
                            ukRegion: 'all',
                            ukSubRegion: 'all',
                            city: 'all',
                          });
                          setVisibleLimit(PAGE_STEP);
                        }}
                        className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                      >
                        <option value="all">All 4 UK Nations</option>
                        <option value="England">England</option>
                        <option value="Wales">Wales</option>
                        <option value="Scotland">Scotland</option>
                        <option value="Northern Ireland">Northern Ireland</option>
                      </select>
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Yorkshire / UK Region
                      </span>
                      <select
                        aria-label="Filter by UK region or Yorkshire sub-region"
                        value={currentUkAreaValue}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === 'all') {
                            onChangeFilters({
                              ...filters,
                              ukRegion: 'all',
                              ukSubRegion: 'all',
                              city: 'all',
                            });
                          } else if (val.startsWith('sub:')) {
                            onChangeFilters({
                              ...filters,
                              ukNation: 'England',
                              ukRegion: 'Yorkshire and the Humber',
                              ukSubRegion: val.slice(4),
                              city: 'all',
                            });
                          } else if (val.startsWith('reg:')) {
                            onChangeFilters({
                              ...filters,
                              ukRegion: val.slice(4),
                              ukSubRegion: 'all',
                              city: 'all',
                            });
                          }
                          setVisibleLimit(PAGE_STEP);
                        }}
                        className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                      >
                        <option value="all">All UK Regions</option>
                        <optgroup label="Yorkshire Sub-Regions">
                          <option value="reg:Yorkshire and the Humber">
                            Yorkshire &amp; The Humber (All)
                          </option>
                          <option value="sub:South Yorkshire">
                            South Yorkshire (Barnsley, Sheffield, Doncaster, Rotherham)
                          </option>
                          <option value="sub:West Yorkshire">
                            West Yorkshire (Wakefield, Leeds, Bradford, Huddersfield)
                          </option>
                          <option value="sub:North Yorkshire">
                            North Yorkshire (York, Harrogate, Dales, Moors, Coast)
                          </option>
                          <option value="sub:East Riding of Yorkshire">
                            East Riding of Yorkshire (Bridlington, Hull, Goole)
                          </option>
                        </optgroup>
                        <optgroup label="Other English Regions">
                          <option value="reg:North East">North East</option>
                          <option value="reg:North West">North West</option>
                          <option value="reg:East Midlands">East Midlands</option>
                          <option value="reg:West Midlands">West Midlands</option>
                          <option value="reg:East of England">East of England</option>
                          <option value="reg:London">London</option>
                          <option value="reg:South East">South East</option>
                          <option value="reg:South West">South West</option>
                        </optgroup>
                      </select>
                    </label>
                  </>
                )}

                {/* City / Region Filter */}
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    City / Town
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
                    <option value="all">All Cities &amp; Towns</option>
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
          <div
            data-testid="empty-filter-state"
            className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-6 text-center text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300"
          >
            <p className="font-semibold text-slate-900 dark:text-white">
              {activeTab === 'favourites'
                ? 'No saved favourite cameras yet.'
                : activeTab === 'recent'
                ? 'No recently viewed cameras yet.'
                : 'No verified cameras match this exact filter.'}
            </p>
            {activeTab === 'favourites' ? (
              <p className="mt-1 max-w-[240px] text-[11px] text-slate-500 dark:text-slate-400">
                Click the heart icon on any camera to bookmark it locally in your browser.
              </p>
            ) : activeTab === 'explore' ? (
              <>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  Many UK town-centre council CCTV systems and National Highways M1/M18 road cameras
                  prohibit third-party embedding. WorldCam never fabricates or proxies restricted
                  feeds.
                </p>

                <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                  {typeof filters.radiusKm === 'number' && filters.radiusKm < 100 && (
                    <button
                      type="button"
                      onClick={() => {
                        const currentR = filters.radiusKm ?? 10;
                        onChangeFilters({
                          ...filters,
                          ukSubRegion: 'all',
                          ukRegion: 'all',
                          radiusKm: currentR < 50 ? 50 : 100,
                          sortByNearest: true,
                        });
                      }}
                      className="rounded-lg bg-emerald-500 px-2.5 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400"
                    >
                      Expand Radius to {filters.radiusKm < 50 ? 50 : 100} km
                    </button>
                  )}
                  {(filters.onlyPlayable || currentDelivery !== 'all') && (
                    <button
                      type="button"
                      onClick={() =>
                        onChangeFilters({
                          ...filters,
                          onlyPlayable: false,
                          deliveryMode: 'all',
                        })
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 hover:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      Include Official External Links
                    </button>
                  )}
                </div>

                {nearestPlayableAlternatives.length > 0 && (
                  <div className="mt-4 w-full border-t border-slate-200 pt-3 text-left dark:border-slate-800">
                    <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Nearest Verified Playable Cameras to {originLabel}
                    </div>
                    <div className="space-y-1.5">
                      {nearestPlayableAlternatives.map(({ camera: alt, distanceKm }) => (
                        <button
                          key={alt.id}
                          type="button"
                          onClick={() => onSelectCamera(alt)}
                          className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left text-[11px] hover:border-sky-500 dark:border-slate-800 dark:bg-slate-950"
                        >
                          <span className="truncate font-medium text-slate-800 dark:text-slate-100">
                            {alt.name}
                          </span>
                          <span className="shrink-0 font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                            {formatDistanceKm(distanceKm)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : null}
          </div>
        ) : (
          <>
            {activeList.slice(0, visibleLimit).map((cam) => {
              const isFav = favourites.includes(cam.id);
              const isSelected = selectedCameraId === cam.id;
              const badge = getDeliveryBadge(cam);
              const showDistance =
                Boolean(filters.radiusKm) ||
                Boolean(filters.sortByNearest) ||
                cam.countryCode === 'GB';
              const distanceKm = showDistance
                ? haversineKm(originLat, originLon, cam.lat, cam.lon)
                : null;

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
                            badge.badgeKind === 'offline'
                              ? 'bg-rose-400'
                              : badge.badgeKind === 'external'
                              ? 'bg-slate-400'
                              : badge.badgeKind === 'live_video'
                              ? 'bg-emerald-400'
                              : badge.badgeKind === 'refreshing_clip'
                              ? 'bg-purple-400'
                              : 'bg-sky-400'
                          }`}
                        />
                        <h3 className="truncate text-xs font-semibold text-slate-900 group-hover:text-sky-600 dark:text-slate-100 dark:group-hover:text-sky-300">
                          {cam.name}
                        </h3>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{countryFlagEmoji(cam.countryCode)}</span>
                        <span className="truncate">
                          {cam.city}
                          {cam.ukSubRegion ? ` · ${cam.ukSubRegion}` : `, ${cam.country}`}
                        </span>
                        {distanceKm !== null && (
                          <span className="rounded bg-emerald-500/10 px-1.5 py-0.2 font-mono text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                            {formatDistanceKm(distanceKm)}
                          </span>
                        )}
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
                    <div className="flex flex-wrap items-center gap-1">
                      <span className={`rounded px-1.5 py-0.5 font-semibold ${badgeClasses(badge.badgeKind)}`}>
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
                      {cam.playbackType === 'external' ? 'Official Link ↗' : 'Watch →'}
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
