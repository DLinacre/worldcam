'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronUp, Compass, X } from 'lucide-react';
import type {
  ActiveViewMode,
  CameraProvider,
  CameraRecord,
  CatalogPayload,
  CoverageSummary,
  FilterState,
  RegionPreset,
  StreamDeliveryFilter,
  UkNation,
} from '@/lib/types';
import {
  BARNSLEY_CENTER,
  buildPresetState,
  DEFAULT_FILTERS,
  detectActivePreset,
  filterCameras,
  isDirectlyPlayable,
} from '@/lib/catalog';
import { GAZETTEER_PLACES, type GazetteerPlace } from '@/lib/gazetteer';
import {
  clearRecentlyViewed,
  loadFavourites,
  loadRecentlyViewed,
  loadRegionPreference,
  loadSpinPreference,
  loadThemePreference,
  recordRecentlyViewed,
  saveRegionPreference,
  saveSpinPreference,
  saveThemePreference,
  toggleFavouriteId,
  type RecentCameraEntry,
  type ThemeMode,
} from '@/lib/storage';
import { HeaderBar } from './HeaderBar';
import { SidebarExplorer } from './SidebarExplorer';
import { GlobeView, type FlyToTarget } from './GlobeView';
import { CameraListView } from './CameraListView';
import { LiveWallView } from './LiveWallView';
import { CameraViewerModal } from './CameraViewerModal';
import { CoverageModal } from './CoverageModal';
import { PwaRegistrar, type BeforeInstallPromptEvent } from './PwaRegistrar';

interface WorldCamAppProps {
  initialProviders: CameraProvider[];
  initialSummary: CoverageSummary;
  initialGeneratedAt: string;
  initialCameras?: CameraRecord[];
}

const VALID_PRESETS = new Set<RegionPreset>([
  'barnsley',
  'south_yorkshire',
  'yorkshire',
  'england',
  'uk',
  'world',
]);

export function WorldCamApp({
  initialProviders,
  initialSummary,
  initialGeneratedAt,
  initialCameras,
}: WorldCamAppProps) {
  const [providers] = useState<CameraProvider[]>(initialProviders);
  const [summary, setSummary] = useState<CoverageSummary>(initialSummary);
  const [generatedAt, setGeneratedAt] = useState<string>(initialGeneratedAt);
  const [allCameras, setAllCameras] = useState<CameraRecord[]>(initialCameras ?? []);
  const [catalogLoading, setCatalogLoading] = useState<boolean>(!initialCameras);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [filters, setFilters] = useState<FilterState>(
    () => buildPresetState('barnsley').filters
  );
  const [activeView, setActiveView] = useState<ActiveViewMode>('globe');
  const [selectedCameraId, setSelectedCameraId] = useState<string | null>(null);
  const [showCoverageModal, setShowCoverageModal] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const [usingCustomLocation, setUsingCustomLocation] = useState<boolean>(false);
  const [locationStatusMessage, setLocationStatusMessage] = useState<string | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(() => loadThemePreference());
  const [autoSpin, setAutoSpin] = useState<boolean>(() => loadSpinPreference());
  const [favourites, setFavourites] = useState<string[]>(() => loadFavourites());
  const [recentEntries, setRecentEntries] = useState<RecentCameraEntry[]>(() =>
    loadRecentlyViewed()
  );
  const [flyToTarget, setFlyToTarget] = useState<FlyToTarget | null>(null);

  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [swUpdateAvailable, setSwUpdateAvailable] = useState<boolean>(false);

  const providersById = useMemo(
    () => new Map(providers.map((p) => [p.id, p])),
    [providers]
  );

  // Sync theme class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Hydrate initial region focus:
  // 1) Explicit URL query params (?preset=..., ?country=..., etc.)
  // 2) User's saved region preference in localStorage (never overwritten on reopen)
  // 3) Brand-new user default: Barnsley (50 km radius, nearest-first)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const presetParam = sp.get('preset') as RegionPreset | null;
    if (presetParam && VALID_PRESETS.has(presetParam)) {
      const built = buildPresetState(presetParam);
      queueMicrotask(() => {
        setFilters(built.filters);
        setFlyToTarget({ ...built.flyTo, nonce: Date.now() });
      });
      return;
    }

    const country = sp.get('country');
    const nation = sp.get('nation');
    const region = sp.get('region');
    const subregion = sp.get('subregion');
    const radius = sp.get('radius');
    const delivery = sp.get('delivery');
    const q = sp.get('q');

    if (country || nation || region || subregion || radius || delivery || q) {
      queueMicrotask(() => {
        setFilters({
          ...DEFAULT_FILTERS,
          query: q ?? '',
          countryCode: country ?? (nation || region || subregion ? 'GB' : 'all'),
          ukNation: (nation as UkNation) ?? 'all',
          ukRegion: region ?? 'all',
          ukSubRegion: subregion ?? 'all',
          radiusKm: radius && Number.isFinite(Number(radius)) ? Number(radius) : null,
          sortByNearest: Boolean(radius),
          deliveryMode: (delivery as StreamDeliveryFilter) ?? 'all',
        });
      });
      return;
    }

    const saved = loadRegionPreference();
    if (saved) {
      if (saved.preset !== 'custom' && VALID_PRESETS.has(saved.preset)) {
        const built = buildPresetState(saved.preset);
        queueMicrotask(() => {
          setFilters(built.filters);
          setFlyToTarget({ ...built.flyTo, nonce: Date.now() });
        });
        return;
      }
      if (saved.filters) {
        queueMicrotask(() => {
          setFilters({
            ...DEFAULT_FILTERS,
            ...saved.filters,
          });
        });
        return;
      }
    }

    // First-use default: Barnsley (50 km, nearest-first)
    const firstUse = buildPresetState('barnsley');
    queueMicrotask(() => {
      setFilters(firstUse.filters);
      setFlyToTarget({ ...firstUse.flyTo, nonce: Date.now() });
    });
  }, []);

  // Load camera catalog JSON if not pre-supplied (e.g. unit tests pass initialCameras directly)
  useEffect(() => {
    if (initialCameras) return;

    let cancelled = false;
    fetch('/data/catalog.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<CatalogPayload>;
      })
      .then((payload) => {
        if (cancelled) return;
        setAllCameras(payload.cameras);
        setSummary(payload.summary);
        setGeneratedAt(payload.generatedAt);
        setCatalogLoading(false);

        // Check URL deep-link (?cam=camera_id)
        if (typeof window !== 'undefined') {
          const sp = new URLSearchParams(window.location.search);
          const camParam = sp.get('cam');
          if (camParam) {
            const target = payload.cameras.find((c) => c.id === camParam);
            if (target) {
              setSelectedCameraId(target.id);
              setRecentEntries((prev) => recordRecentlyViewed(prev, target.id));
              setFlyToTarget({
                lat: target.lat,
                lon: target.lon,
                zoom: 11.5,
                nonce: Date.now(),
              });
            }
          }
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setCatalogError(err instanceof Error ? err.message : 'Failed to load camera catalog');
        setCatalogLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [initialCameras]);

  // Sync deep-link query params (?cam=..., ?preset=...) without full page reloads
  const syncUrlParams = useCallback((updates: Record<string, string | null>) => {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      for (const [k, v] of Object.entries(updates)) {
        if (v) {
          url.searchParams.set(k, v);
        } else {
          url.searchParams.delete(k);
        }
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history API restrictions
    }
  }, []);

  const filteredCameras = useMemo(
    () => filterCameras(allCameras, filters, providersById),
    [allCameras, filters, providersById]
  );

  const { activePlayableCount, activeExternalCount } = useMemo(() => {
    let playable = 0;
    let external = 0;
    for (const cam of filteredCameras) {
      if (isDirectlyPlayable(cam)) {
        playable++;
      } else if (cam.playbackType === 'external' || cam.status === 'external_only') {
        external++;
      }
    }
    return { activePlayableCount: playable, activeExternalCount: external };
  }, [filteredCameras]);

  // Global search autocomplete prioritizes active regional matches, then includes global hits
  const quickCameraMatches = useMemo(() => {
    const q = filters.query.trim();
    if (!q) return filteredCameras.slice(0, 8);
    const localHits = filteredCameras.slice(0, 6);
    if (localHits.length >= 6) return localHits;
    const seen = new Set(localHits.map((c) => c.id));
    const globalHits = filterCameras(
      allCameras,
      { ...DEFAULT_FILTERS, query: q },
      providersById
    );
    const combined = [...localHits];
    for (const cam of globalHits) {
      if (!seen.has(cam.id)) {
        combined.push(cam);
        seen.add(cam.id);
        if (combined.length >= 8) break;
      }
    }
    return combined;
  }, [allCameras, filteredCameras, filters.query, providersById]);

  const activePreset = useMemo(() => detectActivePreset(filters), [filters]);

  const handleUpdateFilters = useCallback(
    (next: FilterState) => {
      setFilters(next);
      const detected = detectActivePreset(next);
      if (detected) {
        saveRegionPreference({
          preset: detected,
        });
      } else {
        const persistedFilters: Partial<FilterState> = {
          continent: next.continent,
          countryCode: next.countryCode,
          ukNation: next.ukNation,
          ukRegion: next.ukRegion,
          ukSubRegion: next.ukSubRegion,
          city: next.city,
          category: next.category,
          playbackType: next.playbackType,
          deliveryMode: next.deliveryMode,
          providerId: next.providerId,
          onlyPlayable: next.onlyPlayable,
          radiusKm: next.radiusKm,
          sortByNearest: next.sortByNearest,
        };
        saveRegionPreference({
          preset: 'custom',
          filters: persistedFilters,
        });
      }
    },
    []
  );

  const selectedIndex = useMemo(
    () =>
      selectedCameraId
        ? filteredCameras.findIndex((c) => c.id === selectedCameraId)
        : -1,
    [filteredCameras, selectedCameraId]
  );

  const selectedCamera = useMemo(() => {
    if (!selectedCameraId) return null;
    return allCameras.find((c) => c.id === selectedCameraId) ?? null;
  }, [allCameras, selectedCameraId]);

  const handleSelectPreset = useCallback(
    (preset: RegionPreset) => {
      const built = buildPresetState(preset);
      setFilters((prev) => ({
        ...built.filters,
        nearbyLat: usingCustomLocation ? prev.nearbyLat : BARNSLEY_CENTER.lat,
        nearbyLon: usingCustomLocation ? prev.nearbyLon : BARNSLEY_CENTER.lon,
        nearbyLabel: usingCustomLocation ? prev.nearbyLabel : BARNSLEY_CENTER.name,
      }));
      setFlyToTarget({
        ...built.flyTo,
        nonce: Date.now(),
      });
      saveRegionPreference({
        preset,
      });
      syncUrlParams({
        preset: preset === 'world' ? null : preset,
        country: null,
        nation: null,
        region: null,
        subregion: null,
        radius: null,
      });
    },
    [syncUrlParams, usingCustomLocation]
  );

  // Strictly opt-in browser geolocation (never called automatically on page load)
  const handleRequestMyLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationStatusMessage('Browser geolocation is unavailable.');
      return;
    }
    setLocationStatusMessage('Locating…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lon = Number(pos.coords.longitude.toFixed(5));
        setUsingCustomLocation(true);
        setLocationStatusMessage(null);
        setFilters((prev) => ({
          ...prev,
          nearbyLat: lat,
          nearbyLon: lon,
          nearbyLabel: 'My Location',
          radiusKm: prev.radiusKm ?? 50,
          sortByNearest: true,
        }));
        setFlyToTarget({
          lat,
          lon,
          zoom: 9.2,
          nonce: Date.now(),
        });
      },
      () => {
        setLocationStatusMessage('Location permission declined — using Barnsley.');
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 120000 }
    );
  }, []);

  const handleResetToBarnsley = useCallback(() => {
    setUsingCustomLocation(false);
    setLocationStatusMessage(null);
    setFilters((prev) => ({
      ...prev,
      nearbyLat: BARNSLEY_CENTER.lat,
      nearbyLon: BARNSLEY_CENTER.lon,
      nearbyLabel: BARNSLEY_CENTER.name,
    }));
    setFlyToTarget({
      lat: BARNSLEY_CENTER.lat,
      lon: BARNSLEY_CENTER.lon,
      zoom: 9.2,
      nonce: Date.now(),
    });
  }, []);

  const handleSelectCamera = useCallback(
    (cam: CameraRecord) => {
      setSelectedCameraId(cam.id);
      setRecentEntries((prev) => recordRecentlyViewed(prev, cam.id));
      syncUrlParams({ cam: cam.id });
      setMobileDrawerOpen(false);
    },
    [syncUrlParams]
  );

  const handleCloseViewer = useCallback(() => {
    setSelectedCameraId(null);
    syncUrlParams({ cam: null });
  }, [syncUrlParams]);

  const handlePrevCamera = useCallback(() => {
    if (selectedIndex > 0) {
      const prevCam = filteredCameras[selectedIndex - 1];
      if (prevCam) handleSelectCamera(prevCam);
    }
  }, [filteredCameras, handleSelectCamera, selectedIndex]);

  const handleNextCamera = useCallback(() => {
    if (selectedIndex >= 0 && selectedIndex < filteredCameras.length - 1) {
      const nextCam = filteredCameras[selectedIndex + 1];
      if (nextCam) handleSelectCamera(nextCam);
    }
  }, [filteredCameras, handleSelectCamera, selectedIndex]);

  const handleFlyToCamera = useCallback((cam: CameraRecord) => {
    setActiveView('globe');
    setMobileDrawerOpen(false);
    setFlyToTarget({
      lat: cam.lat,
      lon: cam.lon,
      zoom: 12,
      nonce: Date.now(),
    });
  }, []);

  const handleFlyToPlace = useCallback((place: GazetteerPlace) => {
    setActiveView('globe');
    setMobileDrawerOpen(false);
    setFlyToTarget({
      lat: place.lat,
      lon: place.lon,
      zoom: place.zoom,
      nonce: Date.now(),
    });
  }, []);

  const handleFlyToCountry = useCallback(
    (countryCode: string) => {
      const gazetteerCountry = GAZETTEER_PLACES.find(
        (p) => p.kind === 'country' && p.countryCode === countryCode
      );
      if (gazetteerCountry) {
        setFlyToTarget({
          lat: gazetteerCountry.lat,
          lon: gazetteerCountry.lon,
          zoom: gazetteerCountry.zoom,
          nonce: Date.now(),
        });
        return;
      }
      const firstCam = allCameras.find((c) => c.countryCode === countryCode);
      if (firstCam) {
        setFlyToTarget({
          lat: firstCam.lat,
          lon: firstCam.lon,
          zoom: 6.5,
          nonce: Date.now(),
        });
      }
    },
    [allCameras]
  );

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      saveThemePreference(next);
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', next === 'dark');
      }
      return next;
    });
  }, []);

  const handleToggleAutoSpin = useCallback(() => {
    setAutoSpin((prev) => {
      const next = !prev;
      saveSpinPreference(next);
      return next;
    });
  }, []);

  const handleToggleFavourite = useCallback((id: string) => {
    setFavourites((prev) => toggleFavouriteId(prev, id));
  }, []);

  const handleClearRecent = useCallback(() => {
    setRecentEntries(clearRecentlyViewed());
  }, []);

  const handleInstallPwa = useCallback(async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  }, [installPrompt]);

  const originLat = filters.nearbyLat ?? BARNSLEY_CENTER.lat;
  const originLon = filters.nearbyLon ?? BARNSLEY_CENTER.lon;
  const originLabel = filters.nearbyLabel ?? BARNSLEY_CENTER.name;

  return (
    <div className="flex h-[100dvh] w-screen flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-globe-bg dark:text-slate-100">
      <PwaRegistrar
        onInstallPromptAvailable={setInstallPrompt}
        onOnlineChange={setIsOnline}
        onUpdateAvailable={() => setSwUpdateAvailable(true)}
      />

      {swUpdateAvailable && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 border-b border-sky-500/40 bg-sky-950/95 px-4 py-1.5 text-xs text-sky-100"
        >
          <span>A newer WorldCam catalog &amp; app shell version is ready.</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-md bg-sky-400 px-2.5 py-0.5 font-semibold text-slate-950 hover:bg-sky-300"
            >
              Reload Now
            </button>
            <button
              type="button"
              onClick={() => setSwUpdateAvailable(false)}
              aria-label="Dismiss update notice"
              className="text-sky-300 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <HeaderBar
        summary={summary}
        query={filters.query}
        onQueryChange={(q) => setFilters((prev) => ({ ...prev, query: q }))}
        quickCameraMatches={quickCameraMatches}
        onSelectCamera={handleSelectCamera}
        onFlyToPlace={handleFlyToPlace}
        activePreset={activePreset}
        onSelectPreset={handleSelectPreset}
        activePlayableCount={activePlayableCount}
        activeExternalCount={activeExternalCount}
        usingCustomLocation={usingCustomLocation}
        locationStatusMessage={locationStatusMessage}
        onRequestMyLocation={handleRequestMyLocation}
        onResetToBarnsley={handleResetToBarnsley}
        activeView={activeView}
        onChangeView={setActiveView}
        onOpenCoverageModal={() => setShowCoverageModal(true)}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        isOnline={isOnline}
        canInstallPwa={Boolean(installPrompt)}
        onInstallPwa={handleInstallPwa}
      />

      {/* Main Responsive Workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Sidebar */}
        <div className="hidden h-full w-[350px] shrink-0 lg:block xl:w-[380px]">
          <SidebarExplorer
            allCameras={allCameras}
            filteredCameras={filteredCameras}
            providers={providers}
            summary={summary}
            filters={filters}
            onChangeFilters={handleUpdateFilters}
            favourites={favourites}
            recentEntries={recentEntries}
            onToggleFavourite={handleToggleFavourite}
            onClearRecent={handleClearRecent}
            onSelectCamera={handleSelectCamera}
            onFlyToCamera={handleFlyToCamera}
            onFlyToCountry={handleFlyToCountry}
            selectedCameraId={selectedCameraId}
          />
        </div>

        {/* Primary Stage: 3D Globe / Directory List / Multi-Cam Live Wall */}
        <main className="relative min-w-0 flex-1 overflow-hidden">
          {catalogLoading && (
            <div className="pointer-events-none absolute right-4 top-4 z-20 rounded-xl border border-slate-700/70 bg-slate-900/90 px-3 py-1.5 text-xs text-sky-300 shadow-lg backdrop-blur-md">
              Loading {summary.totalRegisteredCameras.toLocaleString()} verified camera pins…
            </div>
          )}

          {catalogError && (
            <div className="absolute left-4 right-4 top-4 z-20 rounded-xl border border-rose-500/40 bg-rose-950/90 p-3 text-xs text-rose-200 shadow-lg">
              Could not load camera catalog ({catalogError}). Check connection and reload.
            </div>
          )}

          {activeView === 'globe' ? (
            <GlobeView
              cameras={filteredCameras}
              selectedCameraId={selectedCameraId}
              theme={theme}
              autoSpin={autoSpin}
              onToggleAutoSpin={handleToggleAutoSpin}
              flyToTarget={flyToTarget}
              onSelectCamera={handleSelectCamera}
              onSwitchToList={() => setActiveView('list')}
            />
          ) : activeView === 'list' ? (
            <CameraListView
              cameras={filteredCameras}
              providersById={providersById}
              favourites={favourites}
              originLat={originLat}
              originLon={originLon}
              originLabel={originLabel}
              preferNearestSort={Boolean(filters.radiusKm || filters.sortByNearest || filters.countryCode === 'GB')}
              onToggleFavourite={handleToggleFavourite}
              onSelectCamera={handleSelectCamera}
              onFlyToOnGlobe={handleFlyToCamera}
            />
          ) : (
            <LiveWallView
              cameras={filteredCameras}
              allCameras={allCameras}
              favourites={favourites}
              isOnline={isOnline}
              onSelectCamera={handleSelectCamera}
            />
          )}

          {/* Mobile / Android Bottom Sheet Trigger */}
          <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 -translate-x-1/2 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-950/95 px-4 py-2.5 text-xs font-semibold text-white shadow-2xl backdrop-blur-md"
            >
              <Compass className="h-4 w-4 text-sky-400" />
              <span>Explore &amp; Filter ({filteredCameras.length.toLocaleString()})</span>
              <ChevronUp className="h-4 w-4 text-slate-400" />
            </button>
          </div>
        </main>

        {/* Mobile / Android Slide-Over Explorer Sheet */}
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-40 flex flex-col justify-end bg-slate-950/70 backdrop-blur-sm lg:hidden">
            <div className="flex h-[82dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-slate-700 bg-white dark:bg-slate-950">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
                <span className="text-sm font-bold">Explore Cameras &amp; Filters</span>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close explorer drawer"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1">
                <SidebarExplorer
                  allCameras={allCameras}
                  filteredCameras={filteredCameras}
                  providers={providers}
                  summary={summary}
                  filters={filters}
                  onChangeFilters={handleUpdateFilters}
                  favourites={favourites}
                  recentEntries={recentEntries}
                  onToggleFavourite={handleToggleFavourite}
                  onClearRecent={handleClearRecent}
                  onSelectCamera={handleSelectCamera}
                  onFlyToCamera={handleFlyToCamera}
                  onFlyToCountry={(code) => {
                    handleFlyToCountry(code);
                    setMobileDrawerOpen(false);
                  }}
                  selectedCameraId={selectedCameraId}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Dedicated Full-Featured Camera Viewer Modal */}
      {selectedCamera && (
        <CameraViewerModal
          camera={selectedCamera}
          provider={providersById.get(selectedCamera.providerId)}
          isOnline={isOnline}
          isFavourite={favourites.includes(selectedCamera.id)}
          hasPrev={selectedIndex > 0}
          hasNext={selectedIndex >= 0 && selectedIndex < filteredCameras.length - 1}
          onClose={handleCloseViewer}
          onPrev={handlePrevCamera}
          onNext={handleNextCamera}
          onToggleFavourite={handleToggleFavourite}
          onFlyToCamera={handleFlyToCamera}
          allCameras={allCameras}
          onSelectCamera={handleSelectCamera}
        />
      )}

      {/* Honest Coverage & Source Attribution Modal */}
      {showCoverageModal && (
        <CoverageModal
          summary={summary}
          providers={providers}
          generatedAt={generatedAt}
          onClose={() => setShowCoverageModal(false)}
          onSelectCountry={(code) => {
            handleUpdateFilters({
              ...filters,
              countryCode: code,
              ukNation: 'all',
              ukRegion: 'all',
              ukSubRegion: 'all',
              city: 'all',
              radiusKm: null,
              sortByNearest: false,
            });
            setActiveView('globe');
            handleFlyToCountry(code);
          }}
          onSelectPreset={(preset) => {
            handleSelectPreset(preset);
            setActiveView('globe');
          }}
        />
      )}
    </div>
  );
}
