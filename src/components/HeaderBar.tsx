'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Download,
  Globe2,
  Grid,
  List,
  MapPin,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  Video,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  ActiveViewMode,
  CameraRecord,
  CoverageSummary,
  RegionPreset,
} from '@/lib/types';
import { BARNSLEY_CENTER, countryFlagEmoji } from '@/lib/catalog';
import { searchGazetteer, type GazetteerPlace } from '@/lib/gazetteer';
import type { ThemeMode } from '@/lib/storage';

interface HeaderBarProps {
  summary: CoverageSummary;
  query: string;
  onQueryChange: (q: string) => void;
  quickCameraMatches: CameraRecord[];
  onSelectCamera: (cam: CameraRecord) => void;
  onFlyToPlace: (place: GazetteerPlace) => void;
  activePreset: RegionPreset | null;
  onSelectPreset: (preset: RegionPreset) => void;
  activePlayableCount?: number;
  activeExternalCount?: number;
  usingCustomLocation: boolean;
  locationStatusMessage: string | null;
  onRequestMyLocation: () => void;
  onResetToBarnsley: () => void;
  activeView: ActiveViewMode;
  onChangeView: (view: ActiveViewMode) => void;
  onOpenCoverageModal: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  isOnline: boolean;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
}

const QUICK_PRESETS: Array<{ id: RegionPreset; label: string }> = [
  { id: 'barnsley', label: 'Barnsley (50 km)' },
  { id: 'south_yorkshire', label: 'South Yorkshire' },
  { id: 'yorkshire', label: 'Yorkshire' },
  { id: 'england', label: 'England' },
  { id: 'uk', label: 'United Kingdom' },
  { id: 'world', label: 'World' },
];

export function HeaderBar({
  summary,
  query,
  onQueryChange,
  quickCameraMatches,
  onSelectCamera,
  onFlyToPlace,
  activePreset,
  onSelectPreset,
  activePlayableCount,
  activeExternalCount,
  usingCustomLocation,
  locationStatusMessage,
  onRequestMyLocation,
  onResetToBarnsley,
  activeView,
  onChangeView,
  onOpenCoverageModal,
  theme,
  onToggleTheme,
  isOnline,
  canInstallPwa,
  onInstallPwa,
}: HeaderBarProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const [focused, setFocused] = useState(false);

  const gazetteerHits = searchGazetteer(query, 6);
  const showDropdown =
    focused &&
    query.trim().length > 0 &&
    (gazetteerHits.length > 0 || quickCameraMatches.length > 0);

  // Press '/' to focus global search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close autocomplete dropdown on outside click
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, []);

  const totalPlayable = summary.verifiedPlayableFeeds + summary.dynamicLiveFeeds;
  const refreshingClips = summary.refreshingClipCameras ?? 0;
  const embedPermitted = summary.embedPermittedCameras ?? 0;

  return (
    <header className="relative z-30 border-b border-slate-200 bg-white/95 text-slate-900 backdrop-blur-md dark:border-slate-800/90 dark:bg-slate-950/95 dark:text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4">
        {/* Brand + Honest Coverage Badge */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500/20 to-emerald-500/20 ring-1 ring-sky-500/40">
            <Globe2 className="h-5 w-5 text-sky-500 dark:text-sky-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight sm:text-lg">WorldCam</h1>
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-500/30 dark:text-emerald-300">
                Open Data
              </span>
            </div>
            <p className="hidden text-[11px] text-slate-500 dark:text-slate-400 lg:block">
              {totalPlayable.toLocaleString()} playable ({(summary.liveVideoCameras ?? 0).toLocaleString()}{' '}
              live video
              {embedPermitted > 0 ? ` · ${embedPermitted.toLocaleString()} embeds` : ''}
              {refreshingClips > 0 ? ` · ${refreshingClips.toLocaleString()} video clips` : ''} ·{' '}
              {(summary.periodicSnapshotCameras ?? 0).toLocaleString()} snapshots) ·{' '}
              {summary.supportedCountriesCount} countries
            </p>
          </div>
        </div>

        {/* Global Search & Fly-To Autocomplete */}
        <div ref={dropdownRef} className="relative order-3 w-full md:order-2 md:max-w-md lg:max-w-lg">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onFocus={() => setFocused(true)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && focused) {
                  e.preventDefault();
                  setFocused(false);
                } else if (e.key === 'Enter') {
                  setFocused(false);
                }
              }}
              onChange={(e) => {
                onQueryChange(e.target.value);
                setFocused(true);
              }}
              placeholder="Search Barnsley, Yorkshire, UK towns, or global cameras (press /)…"
              aria-label="Global camera and location search"
              className="w-full rounded-xl border border-slate-300 bg-slate-100/90 py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-500 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-sky-400 dark:focus:bg-slate-900"
            />
            {query && (
              <button
                type="button"
                onClick={() => onQueryChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Instant Gazetteer Fly-To & Top Camera Suggestions */}
          {showDropdown && (
            <div className="absolute left-0 right-0 top-full mt-1.5 max-h-[70vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-slate-700/80 dark:bg-slate-900">
              {gazetteerHits.length > 0 && (
                <div className="mb-2">
                  <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Fly 3D Globe to Place
                  </div>
                  {gazetteerHits.map((place) => (
                    <button
                      key={`${place.kind}-${place.name}`}
                      type="button"
                      onClick={() => {
                        onFlyToPlace(place);
                        setFocused(false);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition hover:bg-sky-500/10"
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <MapPin className="h-3.5 w-3.5 text-sky-400" />
                        <span>{place.name}</span>
                        <span className="text-slate-400">({place.country})</span>
                      </span>
                      <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-500 dark:text-sky-300">
                        Fly To
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {quickCameraMatches.length > 0 && (
                <div>
                  <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Matching Public Cameras
                  </div>
                  {quickCameraMatches.slice(0, 6).map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => {
                        onSelectCamera(cam);
                        setFocused(false);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition hover:bg-emerald-500/10"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Video className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        <span className="truncate font-medium">{cam.name}</span>
                      </span>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {countryFlagEmoji(cam.countryCode)} {cam.city}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* View Switcher + Coverage + Theme + PWA Controls */}
        <div className="order-2 flex items-center gap-1.5 md:order-3">
          {!isOnline && (
            <span
              data-testid="header-offline-pill"
              className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-600 ring-1 ring-amber-500/40 dark:text-amber-300"
            >
              <WifiOff className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Offline Shell</span>
            </span>
          )}

          {/* Globe / List / Multi-Cam Switcher */}
          <div
            role="tablist"
            aria-label="Explorer view mode"
            className="flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-slate-900"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'globe'}
              onClick={() => onChangeView('globe')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                activeView === 'globe'
                  ? 'bg-sky-500 text-slate-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <Globe2 className="h-3.5 w-3.5" />
              <span>Globe</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'list'}
              onClick={() => onChangeView('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                activeView === 'list'
                  ? 'bg-sky-500 text-slate-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>List</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-label="Live Wall"
              aria-selected={activeView === 'wall'}
              onClick={() => onChangeView('wall')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                activeView === 'wall'
                  ? 'bg-sky-500 text-slate-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <Grid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Live Wall</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenCoverageModal}
            title="Inspect UK, Regional & Global Coverage, Licences & Attribution"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-sky-500/50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <ShieldCheck className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
            <span className="hidden xl:inline">Sources & Coverage</span>
          </button>

          {canInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Install</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="rounded-xl border border-slate-200 bg-slate-100 p-2 text-slate-700 transition hover:border-sky-500/50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Quick Region Preset Shortcuts + Opt-In Geolocation Bar */}
      <div
        aria-label="Quick region shortcuts"
        className="flex items-center justify-between gap-2 overflow-x-auto border-t border-slate-200/80 bg-slate-50/80 px-3 py-1.5 text-xs dark:border-slate-800/80 dark:bg-slate-900/60 sm:px-4"
      >
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="hidden text-[11px] font-medium text-slate-500 dark:text-slate-400 sm:inline">
            Quick Focus:
          </span>
          {QUICK_PRESETS.map((preset) => {
            const isActive = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isActive}
                data-testid={`preset-${preset.id}`}
                onClick={() => onSelectPreset(preset.id)}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  isActive
                    ? 'bg-sky-500 text-slate-950 shadow-sm'
                    : 'border border-slate-300/80 bg-white text-slate-700 hover:border-sky-500/60 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-sky-400/60'
                }`}
              >
                {preset.id === 'barnsley' && <MapPin className="h-3 w-3" />}
                {preset.id === 'world' && <Globe2 className="h-3 w-3" />}
                <span>{preset.label}</span>
              </button>
            );
          })}
          {typeof activePlayableCount === 'number' && (
            <span
              data-testid="active-filter-breakdown"
              className="hidden shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white/80 px-2.5 py-0.5 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-300 md:inline-flex"
            >
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {activePlayableCount.toLocaleString()} playable
              </span>
              {typeof activeExternalCount === 'number' && activeExternalCount > 0 && (
                <>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {activeExternalCount.toLocaleString()} official links
                  </span>
                </>
              )}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {locationStatusMessage && (
            <span className="text-[11px] text-amber-600 dark:text-amber-300">
              {locationStatusMessage}
            </span>
          )}
          {usingCustomLocation ? (
            <button
              type="button"
              onClick={onResetToBarnsley}
              className="inline-flex items-center gap-1 rounded-full border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
            >
              <Crosshair className="h-3 w-3" />
              <span>Origin: My Location (Reset to {BARNSLEY_CENTER.name})</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onRequestMyLocation}
              title="Opt-in browser geolocation to sort and filter cameras near you"
              className="inline-flex items-center gap-1 rounded-full border border-slate-300/80 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-emerald-500/60 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-200"
            >
              <Crosshair className="h-3 w-3 text-emerald-400" />
              <span>Use My Location</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
