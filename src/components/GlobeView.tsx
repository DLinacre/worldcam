'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Compass, Globe2, List, MapPin, Orbit, RotateCcw } from 'lucide-react';
import type { CameraRecord } from '@/lib/types';
import {
  BARNSLEY_CENTER,
  camerasToGeoJson,
  countryFlagEmoji,
  PLAYBACK_LABELS,
} from '@/lib/catalog';
import type { ThemeMode } from '@/lib/storage';

const DARK_STYLE_URL = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';
const LIGHT_STYLE_URL = 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';

export interface FlyToTarget {
  lat: number;
  lon: number;
  zoom: number;
  nonce: number;
}

interface GlobeViewProps {
  cameras: CameraRecord[];
  selectedCameraId: string | null;
  theme: ThemeMode;
  autoSpin: boolean;
  onToggleAutoSpin: () => void;
  flyToTarget: FlyToTarget | null;
  onSelectCamera: (camera: CameraRecord) => void;
  onSwitchToList: () => void;
}

interface HoverCard {
  left: number;
  top: number;
  name: string;
  city: string;
  country: string;
  countryCode: string;
  playbackType: CameraRecord['playbackType'];
  status: CameraRecord['status'];
}

export function GlobeView({
  cameras,
  selectedCameraId,
  theme,
  autoSpin,
  onToggleAutoSpin,
  flyToTarget,
  onSelectCamera,
  onSwitchToList,
}: GlobeViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const camerasByIdRef = useRef<Map<string, CameraRecord>>(new Map());
  const userInteractingRef = useRef(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [hoverCard, setHoverCard] = useState<HoverCard | null>(null);

  const geojson = useMemo(() => camerasToGeoJson(cameras), [cameras]);
  const geojsonRef = useRef<ReturnType<typeof camerasToGeoJson>>(geojson);

  useEffect(() => {
    geojsonRef.current = geojson;
    camerasByIdRef.current = new Map(cameras.map((c) => [c.id, c]));
  }, [cameras, geojson]);

  // Helper to configure globe projection, atmosphere, and clustered camera layers on style load
  const setupLayers = (map: maplibregl.Map, currentTheme: ThemeMode) => {
    try {
      map.setProjection({ type: 'globe' });
    } catch {
      // Fallback to mercator if projection API unsupported
    }

    try {
      if (currentTheme === 'dark') {
        map.setSky({
          'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.85, 5, 0.35, 7, 0],
        });
      } else {
        map.setSky({
          'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.45, 5, 0.15, 7, 0],
        });
      }
    } catch {
      // Optional atmosphere polish
    }

    if (!map.getSource('worldcam-cameras')) {
      map.addSource('worldcam-cameras', {
        type: 'geojson',
        data: geojsonRef.current,
        cluster: true,
        clusterMaxZoom: 11,
        clusterRadius: 46,
      });
    }

    if (!map.getLayer('camera-clusters-glow')) {
      map.addLayer({
        id: 'camera-clusters-glow',
        type: 'circle',
        source: 'worldcam-cameras',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': [
            'step',
            ['get', 'point_count'],
            '#38bdf8',
            25,
            '#10b981',
            150,
            '#f59e0b',
          ],
          'circle-radius': ['step', ['get', 'point_count'], 21, 25, 26, 150, 33],
          'circle-opacity': 0.22,
          'circle-blur': 0.45,
        },
      });
    }

    if (!map.getLayer('camera-clusters')) {
      map.addLayer({
        id: 'camera-clusters',
        type: 'circle',
        source: 'worldcam-cameras',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': [
            'step',
            ['get', 'point_count'],
            '#0284c7',
            25,
            '#059669',
            150,
            '#d97706',
          ],
          'circle-radius': ['step', ['get', 'point_count'], 15, 25, 19, 150, 24],
          'circle-stroke-width': 2,
          'circle-stroke-color': currentTheme === 'dark' ? '#e2e8f0' : '#ffffff',
        },
      });
    }

    if (!map.getLayer('camera-cluster-count')) {
      map.addLayer({
        id: 'camera-cluster-count',
        type: 'symbol',
        source: 'worldcam-cameras',
        filter: ['has', 'point_count'],
        layout: {
          'text-field': '{point_count_abbreviated}',
          'text-font': ['Noto Sans Regular'],
          'text-size': 12,
        },
        paint: {
          'text-color': '#ffffff',
        },
      });
    }

    if (!map.getLayer('camera-featured-halo')) {
      map.addLayer({
        id: 'camera-featured-halo',
        type: 'circle',
        source: 'worldcam-cameras',
        filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'featured'], 1]],
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 10, 8, 16],
          'circle-color': '#f59e0b',
          'circle-opacity': 0.35,
          'circle-blur': 0.4,
        },
      });
    }

    if (!map.getLayer('camera-points')) {
      map.addLayer({
        id: 'camera-points',
        type: 'circle',
        source: 'worldcam-cameras',
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color': [
            'case',
            ['==', ['get', 'status'], 'unavailable'],
            '#ef4444',
            ['==', ['get', 'status'], 'external_only'],
            '#94a3b8',
            ['==', ['get', 'featured'], 1],
            '#f59e0b',
            ['==', ['get', 'playbackType'], 'mp4'],
            '#a855f7',
            ['in', ['get', 'playbackType'], ['literal', ['hls', 'mjpeg', 'embed']]],
            '#10b981',
            '#38bdf8',
          ],
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            1,
            ['case', ['==', ['get', 'featured'], 1], 6, 4.2],
            6,
            ['case', ['==', ['get', 'featured'], 1], 8.5, 6],
            12,
            ['case', ['==', ['get', 'featured'], 1], 11, 8.5],
          ],
          'circle-stroke-width': 1.6,
          'circle-stroke-color': currentTheme === 'dark' ? '#020617' : '#ffffff',
        },
      });
    }
  };

  // Initialize MapLibre 3D Globe
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: theme === 'dark' ? DARK_STYLE_URL : LIGHT_STYLE_URL,
        center: [BARNSLEY_CENTER.lon, BARNSLEY_CENTER.lat],
        zoom: 9.6,
        minZoom: 1.1,
        maxZoom: 18,
        maxTileCacheSize: 96,
        attributionControl: false,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'WebGL is unavailable on this device or browser.';
      queueMicrotask(() => setWebglError(msg));
      return;
    }

    mapRef.current = map;

    map.addControl(
      new maplibregl.NavigationControl({ visualizePitch: true, showCompass: true }),
      'bottom-right'
    );
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');

    map.on('load', () => {
      setupLayers(map, theme);
      setMapReady(true);
    });

    map.on('style.load', () => {
      setupLayers(map, theme);
    });

    // Click cluster -> smooth zoom in
    map.on('click', 'camera-clusters', async (e) => {
      const features = map.queryRenderedFeatures(e.point, { layers: ['camera-clusters'] });
      const cluster = features[0];
      if (!cluster) return;
      const clusterId = cluster.properties?.cluster_id;
      const source = map.getSource('worldcam-cameras') as maplibregl.GeoJSONSource | undefined;
      if (!source || clusterId === undefined) return;
      try {
        const expansionZoom = await source.getClusterExpansionZoom(Number(clusterId));
        const coords = (cluster.geometry as GeoJSON.Point).coordinates as [number, number];
        map.easeTo({
          center: coords,
          zoom: Math.min(expansionZoom, 15),
          duration: 650,
        });
      } catch {
        // Ignore cancelled transition
      }
    });

    // Click individual camera pin -> open Camera Viewer
    map.on('click', 'camera-points', (e) => {
      const feature = e.features?.[0];
      const camId = feature?.properties?.id;
      if (!camId) return;
      const cam = camerasByIdRef.current.get(String(camId));
      if (cam) {
        onSelectCamera(cam);
      }
    });

    // Pointer hover preview
    map.on('mouseenter', 'camera-clusters', () => {
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', 'camera-clusters', () => {
      map.getCanvas().style.cursor = '';
    });

    map.on('mousemove', 'camera-points', (e) => {
      if (window.matchMedia?.('(pointer: coarse)').matches) return;
      map.getCanvas().style.cursor = 'pointer';
      const f = e.features?.[0];
      if (!f?.properties) return;
      const maxLeft = (containerRef.current?.clientWidth || 500) - 250;
      setHoverCard({
        left: Math.min(e.point.x + 14, maxLeft),
        top: Math.max(e.point.y - 68, 12),
        name: String(f.properties.name || ''),
        city: String(f.properties.city || ''),
        country: String(f.properties.country || ''),
        countryCode: String(f.properties.countryCode || ''),
        playbackType: f.properties.playbackType as CameraRecord['playbackType'],
        status: f.properties.status as CameraRecord['status'],
      });
    });

    map.on('mouseleave', 'camera-points', () => {
      map.getCanvas().style.cursor = '';
      setHoverCard(null);
    });

    const onStartInteract = () => {
      userInteractingRef.current = true;
    };
    const onEndInteract = () => {
      userInteractingRef.current = false;
    };

    map.on('mousedown', onStartInteract);
    map.on('touchstart', onStartInteract);
    map.on('mouseup', onEndInteract);
    map.on('touchend', onEndInteract);
    map.on('dragend', onEndInteract);

    // Keep WebGL canvas smoothly synced on mobile orientation & drawer layout changes
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      resizeObserver = new ResizeObserver(() => {
        map.resize();
      });
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync filtered camera GeoJSON to MapLibre source
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const source = map.getSource('worldcam-cameras') as maplibregl.GeoJSONSource | undefined;
    if (source) {
      source.setData(geojson);
    }
  }, [geojson, mapReady]);

  // Sync Dark / Light theme basemap
  const prevThemeRef = useRef<ThemeMode>(theme);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || prevThemeRef.current === theme) return;
    prevThemeRef.current = theme;
    map.setStyle(theme === 'dark' ? DARK_STYLE_URL : LIGHT_STYLE_URL);
  }, [theme]);

  // Execute Fly-To animations from search/country/camera actions
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyToTarget) return;
    map.flyTo({
      center: [flyToTarget.lon, flyToTarget.lat],
      zoom: flyToTarget.zoom,
      speed: 1.35,
      curve: 1.4,
      essential: true,
    });
  }, [flyToTarget]);

  // Optional gentle orbital auto-spin at low zoom
  useEffect(() => {
    if (!autoSpin || !mapReady || selectedCameraId) return;
    const timer = window.setInterval(() => {
      const map = mapRef.current;
      if (!map || userInteractingRef.current) return;
      if (map.getZoom() > 4.5) return;
      const center = map.getCenter();
      center.lng -= 0.18;
      map.easeTo({ center, duration: 120, easing: (t) => t });
    }, 120);
    return () => window.clearInterval(timer);
  }, [autoSpin, mapReady, selectedCameraId]);

  const handleFocusBarnsley = () => {
    mapRef.current?.flyTo({
      center: [BARNSLEY_CENTER.lon, BARNSLEY_CENTER.lat],
      zoom: 9.8,
      pitch: 0,
      bearing: 0,
      duration: 950,
    });
  };

  const handleResetGlobe = () => {
    mapRef.current?.flyTo({
      center: [12, 24],
      zoom: 1.85,
      pitch: 0,
      bearing: 0,
      duration: 1100,
    });
  };

  if (webglError) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-slate-950 p-6 text-center text-slate-200">
        <Globe2 className="mb-3 h-12 w-12 text-sky-400" />
        <h2 className="text-lg font-semibold">3D Globe Requires WebGL Acceleration</h2>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          Your current browser or device disabled WebGL ({webglError}). You can browse, filter, and watch all{' '}
          {cameras.length.toLocaleString()} verified cameras in Directory List View.
        </p>
        <button
          type="button"
          onClick={onSwitchToList}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400"
        >
          <List className="h-4 w-4" />
          Open Camera Directory
        </button>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden select-none">
      {/* Radial deep-space backdrop behind the 3D globe */}
      <div
        className={
          theme === 'dark'
            ? 'pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,#0f2442_0%,#050811_68%,#02040a_100%)]'
            : 'pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,#e0f2fe_0%,#f1f5f9_75%)]'
        }
      />

      <div
        ref={containerRef}
        className="relative h-full w-full"
        aria-label="Interactive 3D Global Webcam Globe"
      />

      {/* Floating Legend & Orbit Controls */}
      <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-col gap-2 sm:left-4 sm:top-4">
        <div className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-xl border border-slate-700/60 bg-slate-900/85 px-3 py-2 text-xs text-slate-200 shadow-lg backdrop-blur-md dark:border-slate-700/60 dark:bg-slate-900/85">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#10b981]" />
            Live Video
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-purple-400" />
            Video Clip
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
            Snapshot
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            Landmark
          </span>
          <span className="hidden items-center gap-1.5 sm:inline-flex">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
            Official Link
          </span>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleFocusBarnsley}
            title="Center map on Barnsley & Yorkshire"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-900/85 px-2.5 py-1.5 text-xs font-medium text-slate-200 shadow backdrop-blur-md transition hover:border-sky-500/60 hover:text-white"
          >
            <MapPin className="h-3.5 w-3.5 text-emerald-400" />
            Barnsley
          </button>
          <button
            type="button"
            onClick={handleResetGlobe}
            title="Reset globe to global orbital view"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-900/85 px-2.5 py-1.5 text-xs font-medium text-slate-200 shadow backdrop-blur-md transition hover:border-sky-500/60 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5 text-sky-400" />
            Orbit View
          </button>
          <button
            type="button"
            onClick={onToggleAutoSpin}
            aria-pressed={autoSpin}
            title="Toggle gentle orbital rotation"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium shadow backdrop-blur-md transition ${
              autoSpin
                ? 'border-emerald-500/70 bg-emerald-950/85 text-emerald-200'
                : 'border-slate-700/70 bg-slate-900/85 text-slate-300 hover:border-sky-500/60 hover:text-white'
            }`}
          >
            <Orbit className="h-3.5 w-3.5" />
            {autoSpin ? 'Spinning' : 'Auto-Spin'}
          </button>
        </div>
      </div>

      {/* Hover Tooltip */}
      {hoverCard && (
        <div
          style={{
            left: hoverCard.left,
            top: hoverCard.top,
          }}
          className="pointer-events-none absolute z-20 max-w-[240px] rounded-xl border border-slate-700/80 bg-slate-950/95 px-3 py-2 text-xs text-slate-100 shadow-2xl backdrop-blur-md"
        >
          <div className="truncate font-semibold text-white">{hoverCard.name}</div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-300">
            <span>{countryFlagEmoji(hoverCard.countryCode)}</span>
            <span className="truncate">
              {hoverCard.city}, {hoverCard.country}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[10px] font-medium text-sky-300">
            <Compass className="h-3 w-3" />
            <span>{PLAYBACK_LABELS[hoverCard.playbackType]}</span>
          </div>
        </div>
      )}
    </div>
  );
}
