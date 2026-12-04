'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Heart,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Navigation,
  RefreshCw,
  Share2,
  ShieldCheck,
  Video,
  WifiOff,
  X,
} from 'lucide-react';
import type { CameraProvider, CameraRecord } from '@/lib/types';
import {
  BARNSLEY_CENTER,
  CATEGORY_LABELS,
  countryFlagEmoji,
  findNearestCameras,
  formatDistanceKm,
  getDeliveryBadge,
  getEffectiveVerificationLevel,
  haversineKm,
  isDirectlyPlayable,
  PLAYBACK_LABELS,
  VERIFICATION_LEVEL_LABELS,
} from '@/lib/catalog';
import { appendCacheBuster, resolveSingaporeLtaCamera } from '@/lib/dynamic-resolvers';
import { formatRefreshTimestampUtc } from '@/lib/media-refresh';
import {
  describeYouTubePlayerError,
  extractYouTubeVideoId,
  loadYouTubeIframeApi,
  type YTPlayerInstance,
} from '@/lib/youtube';

interface CameraViewerModalProps {
  camera: CameraRecord;
  provider: CameraProvider | undefined;
  isOnline: boolean;
  isFavourite: boolean;
  hasPrev: boolean;
  hasNext: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleFavourite: (cameraId: string) => void;
  onFlyToCamera: (camera: CameraRecord) => void;
  allCameras?: CameraRecord[];
  onSelectCamera?: (camera: CameraRecord) => void;
}

function safeReloadAndPlay(video: HTMLVideoElement | null, src: string): void {
  if (!video) return;
  try {
    video.src = src;
    if (typeof video.load === 'function') {
      video.load();
    }
    if (typeof video.play === 'function') {
      const maybePromise = video.play();
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          // Autoplay blocked until user interaction
        });
      }
    }
  } catch {
    // Ignore jsdom / detached media errors
  }
}
function releaseVideoDecoder(video: HTMLVideoElement | null): void {
  if (!video) return;
  try {
    video.pause();
    video.removeAttribute('src');
    video.load();
  } catch {
    // Ignore detached cleanup errors
  }
}

export function CameraViewerModal(props: CameraViewerModalProps) {
  return <CameraViewerInner key={props.camera.id} {...props} />;
}

function CameraViewerInner({
  camera,
  provider,
  isOnline,
  isFavourite,
  hasPrev,
  hasNext,
  onClose,
  onPrev,
  onNext,
  onToggleFavourite,
  onFlyToCamera,
  allCameras,
  onSelectCamera,
}: CameraViewerModalProps) {
  const playerShellRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mp4VideoRef = useRef<HTMLVideoElement | null>(null);
  const ytHostRef = useRef<HTMLDivElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const hlsRecoveryAttemptedRef = useRef<boolean>(false);
  const lastGoodMp4UrlRef = useRef<string | null>(null);
  const recoveringMp4Ref = useRef<boolean>(false);

  const [mediaState, setMediaState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState<number>(0);
  const [consecutiveErrors, setConsecutiveErrors] = useState<number>(0);
  const [lastFrameLoadedAt, setLastFrameLoadedAt] = useState<number | null>(null);
  const [isStaleWarning, setIsStaleWarning] = useState<boolean>(false);
  const [staleWarningReason, setStaleWarningReason] = useState<string | null>(null);
  const [isRefreshingBackground, setIsRefreshingBackground] = useState<boolean>(false);
  const [useFallbackImage, setUseFallbackImage] = useState(false);
  const [usingSecondaryUrl, setUsingSecondaryUrl] = useState(false);
  const [resolvedDynamicUrl, setResolvedDynamicUrl] = useState<string | null>(null);
  const [resolvedTimestamp, setResolvedTimestamp] = useState<string | null>(null);
  const [verifiedSnapshotUrl, setVerifiedSnapshotUrl] = useState<string | null>(null);
  const [useStandardYouTubeIframe, setUseStandardYouTubeIframe] = useState(false);
  const [dimensions, setDimensions] = useState<{ w: number; h: number } | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isTheatreFallback, setIsTheatreFallback] = useState(false);

  const isSnapshotMode =
    camera.playbackType === 'image' || (useFallbackImage && Boolean(camera.fallbackUrl));
  const supportsTimedClipRefresh =
    camera.playbackType === 'mp4' &&
    !useFallbackImage &&
    typeof camera.refreshSeconds === 'number' &&
    camera.refreshSeconds > 0;
  const supportsTimedAutoRefresh =
    supportsTimedClipRefresh ||
    (isSnapshotMode && Boolean(camera.refreshSeconds || useFallbackImage));

  const baseRefreshSec =
    camera.refreshSeconds ?? (camera.playbackType === 'mp4' ? 300 : 60);
  const effectiveBackoffSec =
    consecutiveErrors > 0
      ? Math.min(900, baseRefreshSec * Math.pow(2, Math.min(consecutiveErrors, 4)))
      : baseRefreshSec;

  const [secondsUntilRefresh, setSecondsUntilRefresh] = useState<number | null>(
    supportsTimedAutoRefresh ? baseRefreshSec : null
  );

  const youtubeVideoId = useMemo(
    () =>
      camera.playbackType === 'embed'
        ? extractYouTubeVideoId(camera.playbackUrl)
        : null,
    [camera.playbackType, camera.playbackUrl]
  );

  const nearbyAlternatives = useMemo(() => {
    if (!allCameras || allCameras.length === 0) return [];
    const playablePool = allCameras.filter(
      (c) => c.id !== camera.id && isDirectlyPlayable(c)
    );
    return findNearestCameras(playablePool, camera.lat, camera.lon, 3, 2500);
  }, [allCameras, camera.id, camera.lat, camera.lon]);

  // Keyboard navigation: Esc, Left, Right, F
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isTheatreFallback) {
          setIsTheatreFallback(false);
          return;
        }
        onClose();
      } else if (e.key === 'ArrowLeft' && hasPrev) {
        onPrev();
      } else if (e.key === 'ArrowRight' && hasNext) {
        onNext();
      } else if ((e.key === 'f' || e.key === 'F') && !e.metaKey && !e.ctrlKey) {
        onToggleFavourite(camera.id);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    camera.id,
    hasNext,
    hasPrev,
    isTheatreFallback,
    onClose,
    onNext,
    onPrev,
    onToggleFavourite,
  ]);

  // Track native + webkit fullscreen changes
  useEffect(() => {
    const onFsChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const fsActive = Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement);
      setIsFullscreen(fsActive);
      if (fsActive) {
        setIsTheatreFallback(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  // Resolve Singapore LTA real-time timestamped image URLs directly in browser
  useEffect(() => {
    if (!isOnline || camera.dynamicResolver !== 'singapore-lta' || !camera.dynamicKey) {
      return;
    }
    const controller = new AbortController();

    resolveSingaporeLtaCamera(camera.dynamicKey, refreshNonce > 0, controller.signal)
      .then((resolved) => {
        if (!resolved) {
          if (lastFrameLoadedAt) {
            setConsecutiveErrors((c) => c + 1);
            setIsStaleWarning(true);
            setStaleWarningReason(
              `Camera #${camera.dynamicKey} omitted from latest LTA batch — showing last verified frame.`
            );
            return;
          }
          setMediaState('error');
          setConsecutiveErrors((c) => c + 1);
          setErrorMessage(
            `Camera #${camera.dynamicKey} is not in the latest LTA Singapore snapshot batch. Try opening the official LTA portal.`
          );
          return;
        }
        setErrorMessage(null);
        setConsecutiveErrors(0);
        setIsStaleWarning(false);
        setStaleWarningReason(null);
        setResolvedDynamicUrl(resolved.imageUrl);
        setResolvedTimestamp(resolved.timestamp);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (lastFrameLoadedAt) {
          setConsecutiveErrors((c) => c + 1);
          setIsStaleWarning(true);
          setStaleWarningReason(
            `LTA refresh failed (${err instanceof Error ? err.message : 'network error'}) — retrying with backoff.`
          );
          return;
        }
        setMediaState('error');
        setConsecutiveErrors((c) => c + 1);
        setErrorMessage(
          `Could not reach api.data.gov.sg (${err instanceof Error ? err.message : 'network error'}).`
        );
      });

    return () => controller.abort();
  }, [camera.dynamicKey, camera.dynamicResolver, isOnline, lastFrameLoadedAt, refreshNonce]);

  // HLS playback lifecycle (HLS.js with automatic media/network recovery + Safari fallback + clean decoder release)
  useEffect(() => {
    if (
      !isOnline ||
      camera.playbackType !== 'hls' ||
      useFallbackImage ||
      camera.status === 'unavailable' ||
      !camera.playbackUrl
    ) {
      return;
    }

    const video = videoRef.current;
    if (!video) return;

    const streamUrl = camera.playbackUrl;
    hlsRecoveryAttemptedRef.current = false;

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        manifestLoadingTimeOut: 12000,
        levelLoadingTimeOut: 12000,
        fragLoadingTimeOut: 12000,
      });
      hlsRef.current = hls;

      hls.loadSource(streamUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setErrorMessage(null);
        setConsecutiveErrors(0);
        setLastFrameLoadedAt(Date.now());
        setMediaState('ready');
        video.play().catch(() => {
          // Autoplay blocked until user interaction; controls remain active
        });
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal) return;

        if (!hlsRecoveryAttemptedRef.current) {
          hlsRecoveryAttemptedRef.current = true;
          if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls.recoverMediaError();
            return;
          }
          if (
            data.type === Hls.ErrorTypes.NETWORK_ERROR &&
            data.details !== 'manifestLoadError'
          ) {
            hls.startLoad();
            return;
          }
        }

        hls.destroy();
        hlsRef.current = null;

        if (camera.fallbackUrl) {
          setUseFallbackImage(true);
          setMediaState('loading');
          return;
        }

        setMediaState('error');
        setConsecutiveErrors((c) => c + 1);
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          setErrorMessage(
            'The camera operator HLS stream could not be loaded directly in-browser (upstream camera offline, regional block, or missing CORS header). WorldCam never proxies streams without permission — you can retry or open the official source page directly.'
          );
        } else {
          setErrorMessage(`HLS decoder error (${data.details}).`);
        }
      });

      return () => {
        hls.destroy();
        hlsRef.current = null;
        releaseVideoDecoder(video);
      };
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = streamUrl;
      const onLoaded = () => {
        setErrorMessage(null);
        setConsecutiveErrors(0);
        setLastFrameLoadedAt(Date.now());
        setMediaState('ready');
        video.play().catch(() => {});
      };
      const onErr = () => {
        if (camera.fallbackUrl) {
          setUseFallbackImage(true);
          setMediaState('loading');
          return;
        }
        setMediaState('error');
        setErrorMessage(
          'Native HLS playback failed (stream may be temporarily offline or cross-origin restricted).'
        );
      };
      video.addEventListener('loadedmetadata', onLoaded);
      video.addEventListener('error', onErr);
      return () => {
        video.removeEventListener('loadedmetadata', onLoaded);
        video.removeEventListener('error', onErr);
        releaseVideoDecoder(video);
      };
    } else {
      queueMicrotask(() => {
        setMediaState('error');
        setErrorMessage('HLS video streaming is not supported in this browser.');
      });
    }
  }, [
    camera.id,
    camera.playbackType,
    camera.playbackUrl,
    camera.fallbackUrl,
    camera.status,
    isOnline,
    refreshNonce,
    useFallbackImage,
  ]);

  // Official YouTube IFrame Player API integration (detects unavailable/private/embed-restricted streams at runtime)
  useEffect(() => {
    if (
      !isOnline ||
      camera.playbackType !== 'embed' ||
      useFallbackImage ||
      camera.status === 'unavailable' ||
      !youtubeVideoId ||
      useStandardYouTubeIframe ||
      !ytHostRef.current
    ) {
      return;
    }

    let cancelled = false;
    let player: YTPlayerInstance | null = null;
    const hostEl = ytHostRef.current;
    hostEl.innerHTML = '';
    const mountNode = document.createElement('div');
    mountNode.className = 'h-full min-h-[320px] w-full sm:min-h-[440px]';
    hostEl.appendChild(mountNode);

    const readyFallbackTimer = window.setTimeout(() => {
      if (!cancelled) {
        setMediaState((prev) => (prev === 'loading' ? 'ready' : prev));
      }
    }, 9000);

    loadYouTubeIframeApi(7000)
      .then((yt) => {
        if (cancelled) return;
        player = new yt.Player(mountNode, {
          videoId: youtubeVideoId,
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: 1,
            mute: 1,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => {
              if (cancelled) return;
              const iframe = event.target.getIframe?.();
              if (iframe) {
                iframe.setAttribute('title', camera.name);
                iframe.setAttribute('allowfullscreen', 'true');
                iframe.setAttribute(
                  'allow',
                  'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen'
                );
                iframe.setAttribute('data-testid', 'youtube-embed-iframe');
                iframe.className =
                  'h-full min-h-[320px] w-full border-0 sm:min-h-[440px]';
              }
              try {
                event.target.mute();
                event.target.playVideo();
              } catch {
                // Autoplay gesture required on some mobile browsers
              }
              setMediaState((prev) => (prev === 'loading' ? 'ready' : prev));
            },
            onStateChange: (event) => {
              if (cancelled) return;
              if (
                event.data === yt.PlayerState.PLAYING ||
                event.data === yt.PlayerState.BUFFERING
              ) {
                setErrorMessage(null);
                setConsecutiveErrors(0);
                setMediaState('ready');
                if (event.data === yt.PlayerState.PLAYING) {
                  setLastFrameLoadedAt(Date.now());
                }
              }
            },
            onError: (event) => {
              if (cancelled) return;
              const code = Number(event.data);
              setConsecutiveErrors((c) => c + 1);
              setMediaState('error');
              setErrorMessage(describeYouTubePlayerError(code));
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          setUseStandardYouTubeIframe(true);
        }
      });

    return () => {
      cancelled = true;
      window.clearTimeout(readyFallbackTimer);
      try {
        player?.destroy();
      } catch {
        // Ignore teardown errors
      }
      hostEl.innerHTML = '';
    };
  }, [
    camera.id,
    camera.name,
    camera.playbackType,
    camera.status,
    isOnline,
    refreshNonce,
    useFallbackImage,
    useStandardYouTubeIframe,
    youtubeVideoId,
  ]);

  // Safe MP4 refreshing clip loader + decoder cleanup on unmount / camera switch
  const targetMp4Url = useMemo(() => {
    if (camera.playbackType !== 'mp4' || useFallbackImage || !camera.playbackUrl) {
      return null;
    }
    return appendCacheBuster(camera.playbackUrl, refreshNonce);
  }, [camera.playbackType, camera.playbackUrl, refreshNonce, useFallbackImage]);

  useEffect(() => {
    if (
      !isOnline ||
      camera.playbackType !== 'mp4' ||
      useFallbackImage ||
      camera.status === 'unavailable' ||
      !targetMp4Url
    ) {
      return;
    }

    const video = mp4VideoRef.current;
    if (!video) return;

    recoveringMp4Ref.current = false;
    safeReloadAndPlay(video, targetMp4Url);
  }, [camera.id, camera.playbackType, camera.status, isOnline, targetMp4Url, useFallbackImage]);

  // Always release MP4 hardware decoder on modal close or camera switch
  useEffect(() => {
    const video = mp4VideoRef.current;
    return () => {
      releaseVideoDecoder(video);
    };
  }, [camera.id]);

  // Compute candidate image URL for snapshots / MJPEG
  const candidateImageUrl = useMemo((): string | null => {
    if (camera.dynamicResolver === 'singapore-lta') {
      return resolvedDynamicUrl
        ? appendCacheBuster(resolvedDynamicUrl, refreshNonce)
        : null;
    }
    if (useFallbackImage && camera.fallbackUrl) {
      return appendCacheBuster(camera.fallbackUrl, refreshNonce);
    }
    const base =
      usingSecondaryUrl && camera.fallbackUrl ? camera.fallbackUrl : camera.playbackUrl;
    if (!base) return null;
    return camera.playbackType === 'mjpeg'
      ? appendCacheBuster(base, refreshNonce)
      : appendCacheBuster(base, refreshNonce);
  }, [
    camera.dynamicResolver,
    camera.fallbackUrl,
    camera.playbackType,
    camera.playbackUrl,
    refreshNonce,
    resolvedDynamicUrl,
    useFallbackImage,
    usingSecondaryUrl,
  ]);

  // Preload subsequent snapshot refreshes offscreen so failed refreshes keep last valid frame visible
  useEffect(() => {
    if (
      !isOnline ||
      !isSnapshotMode ||
      camera.status === 'unavailable' ||
      !candidateImageUrl
    ) {
      return;
    }

    // Initial load: rendered directly by visible <img>; subsequent refreshes preload offscreen
    if (refreshNonce === 0 || !verifiedSnapshotUrl) {
      return;
    }

    let cancelled = false;
    const probe = new Image();
    probe.referrerPolicy = 'no-referrer';

    probe.onload = () => {
      if (cancelled) return;
      setIsRefreshingBackground(false);
      if (probe.naturalWidth > 0) {
        setVerifiedSnapshotUrl(candidateImageUrl);
        setDimensions({ w: probe.naturalWidth, h: probe.naturalHeight });
        setConsecutiveErrors(0);
        setLastFrameLoadedAt(Date.now());
        setIsStaleWarning(false);
        setStaleWarningReason(null);
        setSecondsUntilRefresh(baseRefreshSec);
        setMediaState('ready');
      } else {
        setConsecutiveErrors((prev) => {
          const nextErr = prev + 1;
          setSecondsUntilRefresh(
            Math.min(900, baseRefreshSec * Math.pow(2, Math.min(nextErr, 4)))
          );
          return nextErr;
        });
        setIsStaleWarning(true);
        setStaleWarningReason(
          'Snapshot refresh returned an empty image — keeping previous frame and retrying with backoff.'
        );
      }
    };

    probe.onerror = () => {
      if (cancelled) return;
      setIsRefreshingBackground(false);
      setConsecutiveErrors((prev) => {
        const nextErr = prev + 1;
        setSecondsUntilRefresh(
          Math.min(900, baseRefreshSec * Math.pow(2, Math.min(nextErr, 4)))
        );
        return nextErr;
      });
      setIsStaleWarning(true);
      setStaleWarningReason(
        'Latest snapshot refresh failed — keeping last verified frame and retrying with backoff.'
      );
    };

    probe.src = candidateImageUrl;
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseRefreshSec, camera.id, camera.status, candidateImageUrl, isOnline, isSnapshotMode]);

  // Unified wall-clock auto-refresh timer for BOTH refreshing MP4 clips and still snapshots
  // Resilient to mobile browser timer throttling and pauses cleanly when document is hidden
  useEffect(() => {
    if (!isOnline || !supportsTimedAutoRefresh) {
      return;
    }
    if (mediaState === 'loading' && lastFrameLoadedAt === null) return;

    let nextDeadlineMs = Date.now() + effectiveBackoffSec * 1000;

    const triggerRefresh = (now: number) => {
      nextDeadlineMs = now + effectiveBackoffSec * 1000;
      setSecondsUntilRefresh(effectiveBackoffSec);
      setIsRefreshingBackground(true);
      setRefreshNonce(now);
    };

    const tick = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      const now = Date.now();
      const remainingSec = Math.max(0, Math.ceil((nextDeadlineMs - now) / 1000));
      if (remainingSec <= 0) {
        triggerRefresh(now);
      } else {
        setSecondsUntilRefresh(remainingSec);
      }

      if (lastFrameLoadedAt && now - lastFrameLoadedAt > baseRefreshSec * 2500) {
        setIsStaleWarning(true);
      }
    };

    const interval = window.setInterval(tick, 1000);

    const onVisibilityChange = () => {
      if (document.visibilityState !== 'hidden') {
        const now = Date.now();
        if (
          now >= nextDeadlineMs ||
          (lastFrameLoadedAt && now - lastFrameLoadedAt >= effectiveBackoffSec * 1000)
        ) {
          triggerRefresh(now);
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [
    baseRefreshSec,
    camera.id,
    effectiveBackoffSec,
    isOnline,
    lastFrameLoadedAt,
    mediaState,
    refreshNonce,
    supportsTimedAutoRefresh,
  ]);

  const handleManualRefresh = () => {
    if (lastFrameLoadedAt === null) {
      setMediaState('loading');
    } else {
      setIsRefreshingBackground(true);
    }
    setErrorMessage(null);
    setConsecutiveErrors(0);
    setIsStaleWarning(false);
    setStaleWarningReason(null);
    setSecondsUntilRefresh(
      supportsTimedAutoRefresh ? (camera.refreshSeconds ?? 60) : null
    );
    setRefreshNonce(Date.now());
  };

  const handleShare = async () => {
    if (typeof window === 'undefined') return;
    const shareUrl = new URL(window.location.href);
    shareUrl.searchParams.set('cam', camera.id);
    const urlText = shareUrl.toString();

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(urlText);
      }
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2200);
    } catch {
      // Ignore clipboard permission denial
    }
  };

  const handleToggleFullscreen = async () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const activeFs = doc.fullscreenElement ?? doc.webkitFullscreenElement;
    if (activeFs) {
      try {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } catch {
        // Ignore
      }
      setIsFullscreen(false);
      return;
    }

    if (isTheatreFallback) {
      setIsTheatreFallback(false);
      return;
    }

    const el = playerShellRef.current as
      | (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void })
      | null;
    const activeVideo = (mp4VideoRef.current ?? videoRef.current) as
      | (HTMLVideoElement & { webkitEnterFullscreen?: () => void })
      | null;

    try {
      if (el?.requestFullscreen) {
        await el.requestFullscreen();
        return;
      }
      if (el?.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
        return;
      }
      if (activeVideo?.webkitEnterFullscreen) {
        activeVideo.webkitEnterFullscreen();
        return;
      }
      setIsTheatreFallback(true);
    } catch {
      setIsTheatreFallback(true);
    }
  };

  const deliveryBadge = getDeliveryBadge(camera);
  const verificationLevel = getEffectiveVerificationLevel(camera);
  const barnsleyDistanceKm =
    camera.countryCode === 'GB'
      ? haversineKm(BARNSLEY_CENTER.lat, BARNSLEY_CENTER.lon, camera.lat, camera.lon)
      : null;

  const renderNearbyAlternatives = () => {
    if (!onSelectCamera || nearbyAlternatives.length === 0) return null;
    return (
      <div className="mt-4 w-full max-w-lg border-t border-slate-800 pt-3 text-left">
        <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Nearest Verified Playable Cameras
        </div>
        <div className="grid gap-1.5 sm:grid-cols-3">
          {nearbyAlternatives.map(({ camera: alt, distanceKm }) => (
            <button
              key={alt.id}
              type="button"
              onClick={() => onSelectCamera(alt)}
              className="flex flex-col rounded-lg border border-slate-700/80 bg-slate-900/90 p-2 text-left text-xs transition hover:border-sky-500"
            >
              <span className="truncate font-semibold text-white">{alt.name}</span>
              <span className="mt-0.5 text-[10px] text-emerald-400">
                {countryFlagEmoji(alt.countryCode)} {alt.city} · {formatDistanceKm(distanceKm)}
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  };

  const renderPlayerStage = () => {
    // 1. Honest Offline Handling
    if (!isOnline) {
      return (
        <div
          data-testid="viewer-offline-state"
          className="flex h-full min-h-[280px] flex-col items-center justify-center gap-3 p-6 text-center"
        >
          <div className="rounded-full bg-amber-500/15 p-3.5 text-amber-400">
            <WifiOff className="h-8 w-8" />
          </div>
          <h3 className="text-base font-semibold text-white">You Are Currently Offline</h3>
          <p className="max-w-md text-sm text-slate-300">
            WorldCam caches camera locations, licences, and directory metadata for offline browsing,
            but never simulates or spoofs live camera feeds when offline. Reconnect to load the live
            stream from{' '}
            <span className="font-medium text-white">
              {provider?.operator ?? camera.country}
            </span>
            .
          </p>
        </div>
      );
    }

    // 2. Known Operator Outage / Unavailable
    if (camera.status === 'unavailable') {
      return (
        <div
          data-testid="viewer-unavailable-state"
          className="flex h-full min-h-[280px] flex-col items-center justify-center gap-3 p-6 text-center"
        >
          <div className="rounded-full bg-rose-500/15 p-3.5 text-rose-400">
            <AlertTriangle className="h-8 w-8" />
          </div>
          <h3 className="text-base font-semibold text-white">
            Reported Non-Operational by Camera Operator
          </h3>
          <p className="max-w-lg text-sm text-slate-300">
            {camera.note ||
              camera.verificationError ||
              'This public camera is currently reported out of service by its operator or failed automated verification. WorldCam displays actual operational status rather than stale or simulated footage.'}
          </p>
          <a
            href={camera.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
          >
            Check Official Operator Status
            <ExternalLink className="h-4 w-4" />
          </a>
          {renderNearbyAlternatives()}
        </div>
      );
    }

    // 3. Operator-Restricted / External-Only Portal Mode
    if (camera.playbackType === 'external' || camera.status === 'external_only') {
      return (
        <div
          data-testid="viewer-external-state"
          className="flex h-full min-h-[280px] flex-col items-center justify-center gap-3 p-6 text-center"
        >
          <div className="rounded-full bg-sky-500/15 p-3.5 text-sky-400">
            <ShieldCheck className="h-8 w-8" />
          </div>
          <h3 className="text-base font-semibold text-white">
            Direct Embedding Restricted — Official Public Link Available
          </h3>
          <p className="max-w-lg text-sm text-slate-300">
            {camera.note ||
              provider?.corsNote ||
              'To respect the operator’s terms of use and security headers without proxying footage, WorldCam links directly to the official public webcam page.'}
          </p>
          <a
            href={camera.playbackUrl || camera.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            Open Official Live Camera Page
            <ExternalLink className="h-4 w-4" />
          </a>
          {renderNearbyAlternatives()}
        </div>
      );
    }

    // 4. Error state with exponential backoff indicator, manual retry, fallback switch & official link
    if (mediaState === 'error') {
      return (
        <div
          data-testid="viewer-error-state"
          className="flex h-full min-h-[280px] flex-col items-center justify-center gap-3 p-6 text-center"
        >
          <div className="rounded-full bg-amber-500/15 p-3.5 text-amber-400">
            <AlertTriangle className="h-8 w-8" />
          </div>
          <h3 className="text-base font-semibold text-white">
            Live Feed Temporarily Unreachable
          </h3>
          <p className="max-w-lg text-xs leading-relaxed text-slate-300">
            {errorMessage ||
              'The upstream camera server did not respond or rejected cross-origin browser playback.'}
          </p>
          {consecutiveErrors > 0 &&
            supportsTimedAutoRefresh &&
            secondsUntilRefresh !== null && (
              <p className="text-[11px] text-amber-300/90">
                Auto-retrying with backoff in {secondsUntilRefresh}s (attempt #
                {consecutiveErrors + 1})
              </p>
            )}
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleManualRefresh}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Now
            </button>
            {camera.fallbackUrl && !useFallbackImage && (
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null);
                  setMediaState('loading');
                  setUseFallbackImage(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                Switch to Snapshot Feed
              </button>
            )}
            <a
              href={camera.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
            >
              View on Official Site
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
          {renderNearbyAlternatives()}
        </div>
      );
    }

    // 5a. Official YouTube IFrame Player API Embed (verifies playing state & catches error codes)
    if (
      camera.playbackType === 'embed' &&
      !useFallbackImage &&
      youtubeVideoId &&
      !useStandardYouTubeIframe
    ) {
      return (
        <div
          ref={ytHostRef}
          data-testid="youtube-player-host"
          className="h-full min-h-[320px] w-full sm:min-h-[440px]"
        />
      );
    }

    // 5b. Non-YouTube Official Embed or Fallback YouTube Iframe
    if (camera.playbackType === 'embed' && !useFallbackImage && camera.playbackUrl) {
      return (
        <iframe
          key={`${camera.id}-${refreshNonce}`}
          src={camera.playbackUrl}
          title={camera.name}
          className="h-full min-h-[320px] w-full border-0 sm:min-h-[440px]"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          onLoad={() => {
            setLastFrameLoadedAt(Date.now());
            setMediaState('ready');
          }}
        />
      );
    }

    // 6. HLS Live Stream
    if (camera.playbackType === 'hls' && !useFallbackImage) {
      return (
        <video
          ref={videoRef}
          key={`${camera.id}-${refreshNonce}`}
          controls
          muted
          playsInline
          autoPlay
          poster={camera.fallbackUrl || camera.previewUrl || undefined}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            if (v.videoWidth && v.videoHeight) {
              setDimensions({ w: v.videoWidth, h: v.videoHeight });
            }
            setLastFrameLoadedAt(Date.now());
            setMediaState('ready');
          }}
          className="max-h-[68vh] w-full bg-black object-contain"
        />
      );
    }

    // 7. Authorised MP4 Clip (Auto-refreshing clip when refreshSeconds > 0, or honest Looping Clip)
    if (camera.playbackType === 'mp4' && !useFallbackImage && camera.playbackUrl) {
      return (
        <video
          ref={mp4VideoRef}
          poster={camera.fallbackUrl || camera.previewUrl || undefined}
          controls
          loop
          muted
          playsInline
          autoPlay
          onLoadedData={(e) => {
            setIsRefreshingBackground(false);
            if (recoveringMp4Ref.current) {
              recoveringMp4Ref.current = false;
              setMediaState('ready');
              return;
            }
            const v = e.currentTarget;
            if (v.videoWidth && v.videoHeight) {
              setDimensions({ w: v.videoWidth, h: v.videoHeight });
            }
            lastGoodMp4UrlRef.current = v.currentSrc || targetMp4Url;
            setConsecutiveErrors(0);
            setLastFrameLoadedAt(Date.now());
            setIsStaleWarning(false);
            setStaleWarningReason(null);
            if (supportsTimedClipRefresh) {
              setSecondsUntilRefresh(baseRefreshSec);
            }
            setMediaState('ready');
          }}
          onError={() => {
            setIsRefreshingBackground(false);
            // Playback recovery: if an earlier clip loaded cleanly, keep playing it and display a stale-feed warning with backoff
            if (
              lastGoodMp4UrlRef.current &&
              mp4VideoRef.current &&
              !recoveringMp4Ref.current
            ) {
              recoveringMp4Ref.current = true;
              setConsecutiveErrors((prev) => {
                const nextErr = prev + 1;
                setSecondsUntilRefresh(
                  Math.min(900, baseRefreshSec * Math.pow(2, Math.min(nextErr, 4)))
                );
                return nextErr;
              });
              setIsStaleWarning(true);
              setStaleWarningReason(
                'Latest video clip refresh failed — replaying last verified clip and retrying with backoff.'
              );
              safeReloadAndPlay(mp4VideoRef.current, lastGoodMp4UrlRef.current);
              return;
            }

            if (camera.fallbackUrl) {
              setUseFallbackImage(true);
              setMediaState('loading');
            } else {
              setConsecutiveErrors((c) => c + 1);
              setMediaState('error');
              setErrorMessage(
                'Authorised MP4 clip is temporarily unavailable from upstream server.'
              );
            }
          }}
          className="max-h-[68vh] w-full bg-black object-contain"
        />
      );
    }

    // 8. MJPEG Live Stream or Periodic Snapshot
    const imgUrlToRender =
      camera.playbackType === 'mjpeg'
        ? candidateImageUrl
        : verifiedSnapshotUrl || candidateImageUrl;

    if (!imgUrlToRender) {
      return (
        <div className="flex h-full min-h-[280px] items-center justify-center text-sm text-slate-400">
          Resolving live open-data camera feed…
        </div>
      );
    }

    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={imgUrlToRender}
        alt={`${camera.name} — ${camera.city}, ${camera.country}`}
        onLoad={(e) => {
          const img = e.currentTarget;
          if (img.naturalWidth && img.naturalHeight) {
            setDimensions({ w: img.naturalWidth, h: img.naturalHeight });
          } else if (!lastFrameLoadedAt) {
            setMediaState('error');
            setErrorMessage('Camera endpoint returned an empty 0×0 image.');
            return;
          }
          setIsRefreshingBackground(false);
          setVerifiedSnapshotUrl(img.currentSrc || imgUrlToRender);
          setConsecutiveErrors(0);
          setLastFrameLoadedAt((prev) => prev ?? Date.now());
          setIsStaleWarning(false);
          setStaleWarningReason(null);
          setSecondsUntilRefresh(baseRefreshSec);
          setMediaState('ready');
        }}
        onError={() => {
          setIsRefreshingBackground(false);
          if (
            !usingSecondaryUrl &&
            camera.fallbackUrl &&
            camera.fallbackUrl !== camera.playbackUrl
          ) {
            setUsingSecondaryUrl(true);
            setVerifiedSnapshotUrl(null);
            setMediaState('loading');
            return;
          }
          setConsecutiveErrors((prev) => {
            const nextErr = prev + 1;
            const nextWait = Math.min(
              900,
              baseRefreshSec * Math.pow(2, Math.min(nextErr, 4))
            );
            setSecondsUntilRefresh(nextWait);
            return nextErr;
          });
          setMediaState('error');
          setErrorMessage(
            camera.playbackType === 'mjpeg'
              ? 'Upstream MJPEG stream disconnected or is temporarily offline.'
              : 'Camera image could not be loaded from the operator server (camera may be undergoing maintenance).'
          );
        }}
        className="max-h-[68vh] w-full bg-black object-contain"
      />
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-viewer-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-1.5 backdrop-blur-md sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`flex w-full flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900 text-slate-100 shadow-2xl ${
          isTheatreFallback
            ? 'h-[98dvh] max-w-[98vw]'
            : 'max-h-[95dvh] max-w-5xl'
        }`}
      >
        {/* Top Navigation Bar (compact in landscape mobile) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/80 px-3.5 py-2.5 sm:px-4 sm:py-3 max-lg:landscape:py-1.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-sky-500/60 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Return to Globe</span>
            </button>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="camera-viewer-title"
                  className="truncate text-sm font-semibold text-white sm:text-base"
                >
                  {camera.name}
                </h2>
                <span
                  data-testid="modal-delivery-badge"
                  className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wider ${
                    deliveryBadge.badgeKind === 'live_video'
                      ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                      : deliveryBadge.badgeKind === 'refreshing_clip'
                      ? 'bg-purple-500/20 text-purple-300 ring-1 ring-purple-500/40'
                      : deliveryBadge.badgeKind === 'external'
                      ? 'bg-slate-500/20 text-slate-300 ring-1 ring-slate-500/40'
                      : deliveryBadge.badgeKind === 'offline'
                      ? 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40'
                      : 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/40'
                  }`}
                >
                  {deliveryBadge.shortLabel}
                </span>
              </div>
              <p className="flex flex-wrap items-center gap-1.5 truncate text-xs text-slate-400 max-lg:landscape:hidden">
                <span>{countryFlagEmoji(camera.countryCode)}</span>
                <span>
                  {camera.city}
                  {camera.ukSubRegion
                    ? ` · ${camera.ukSubRegion}`
                    : camera.ukRegion
                    ? ` · ${camera.ukRegion}`
                    : ''}{' '}
                  · {camera.country}
                </span>
                {barnsleyDistanceKm !== null && (
                  <>
                    <span className="text-slate-600">•</span>
                    <span className="font-mono text-[11px] text-emerald-300">
                      {formatDistanceKm(barnsleyDistanceKm)} from {BARNSLEY_CENTER.name}
                    </span>
                  </>
                )}
                <span className="text-slate-600">•</span>
                <span className="font-mono text-[11px] text-slate-400">
                  {camera.lat.toFixed(4)}°, {camera.lon.toFixed(4)}°
                </span>
              </p>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onPrev}
              disabled={!hasPrev}
              title="Previous camera (←)"
              aria-label="Previous camera"
              className="rounded-lg border border-slate-700 bg-slate-800/80 p-2 text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={!hasNext}
              title="Next camera (→)"
              aria-label="Next camera"
              className="rounded-lg border border-slate-700 bg-slate-800/80 p-2 text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onToggleFavourite(camera.id)}
              aria-pressed={isFavourite}
              title="Toggle favourite (F)"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
                isFavourite
                  ? 'border-rose-500/70 bg-rose-500/20 text-rose-200'
                  : 'border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <Heart
                className={`h-4 w-4 ${isFavourite ? 'fill-rose-400 text-rose-400' : ''}`}
              />
              <span className="hidden md:inline">{isFavourite ? 'Saved' : 'Save'}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              title="Copy shareable link to this camera"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
            >
              {copiedShare ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" />
                  <span className="text-emerald-300">Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="h-4 w-4" />
                  <span className="hidden md:inline">Share</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close camera viewer"
              className="rounded-lg border border-slate-700 bg-slate-800/80 p-2 text-slate-300 transition hover:bg-rose-500/20 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {/* Video / Image Stage */}
          <div
            ref={playerShellRef}
            data-testid="viewer-media-stage"
            className="relative flex min-h-[240px] w-full items-center justify-center bg-black sm:min-h-[400px]"
          >
            {mediaState === 'loading' &&
              isOnline &&
              camera.status !== 'unavailable' &&
              camera.playbackType !== 'external' && (
                <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-slate-950/60 text-xs text-slate-300">
                  <RefreshCw className="h-6 w-6 animate-spin text-sky-400" />
                  <span>Connecting directly to official camera feed…</span>
                </div>
              )}

            {renderPlayerStage()}

            {/* Stale Feed Warning Banner (for both refreshing MP4 clips and snapshots) */}
            {isStaleWarning && mediaState === 'ready' && (
              <div
                role="alert"
                data-testid="stale-feed-warning"
                className="absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-950/90 px-2.5 py-1.5 text-[11px] text-amber-200 backdrop-blur-md"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>
                  {staleWarningReason ||
                    'Feed update delayed upstream — click Refresh to re-probe'}
                  {secondsUntilRefresh !== null ? ` (retry in ${secondsUntilRefresh}s)` : ''}
                </span>
              </div>
            )}

            {/* Floating Stage Controls (Refresh / Video-Still Switch / Fullscreen) */}
            {isOnline &&
              camera.playbackType !== 'external' &&
              camera.status !== 'unavailable' && (
                <div className="absolute right-3 top-3 z-20 flex items-center gap-1.5">
                  {(camera.playbackType === 'image' ||
                    camera.playbackType === 'mp4' ||
                    useFallbackImage) && (
                    <button
                      type="button"
                      data-testid="manual-refresh-btn"
                      onClick={handleManualRefresh}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950/85 px-2.5 py-1.5 text-xs font-medium text-slate-200 backdrop-blur-md hover:text-white"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 text-sky-400 ${
                          isRefreshingBackground ? 'animate-spin' : ''
                        }`}
                      />
                      <span>
                        {supportsTimedAutoRefresh
                          ? `Refresh${
                              secondsUntilRefresh !== null ? ` (${secondsUntilRefresh}s)` : ''
                            }`
                          : 'Reload Clip'}
                      </span>
                    </button>
                  )}

                  {camera.fallbackUrl &&
                    (camera.playbackType === 'mp4' || camera.playbackType === 'hls') && (
                      <button
                        type="button"
                        onClick={() => {
                          setUseFallbackImage((v) => !v);
                          setMediaState('loading');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950/85 px-2.5 py-1.5 text-xs font-medium text-slate-200 backdrop-blur-md hover:text-white"
                      >
                        {useFallbackImage ? (
                          <>
                            <Video className="h-3.5 w-3.5 text-emerald-400" />
                            Live Video
                          </>
                        ) : (
                          <>
                            <ImageIcon className="h-3.5 w-3.5 text-sky-400" />
                            Still Snapshot
                          </>
                        )}
                      </button>
                    )}

                  <button
                    type="button"
                    data-testid="fullscreen-toggle-btn"
                    onClick={handleToggleFullscreen}
                    title="Toggle Fullscreen"
                    aria-label="Toggle Fullscreen"
                    className="rounded-lg border border-slate-700/80 bg-slate-950/85 p-1.5 text-slate-200 backdrop-blur-md hover:text-white"
                  >
                    {isFullscreen || isTheatreFallback ? (
                      <Minimize2 className="h-4 w-4" />
                    ) : (
                      <Maximize2 className="h-4 w-4" />
                    )}
                  </button>
                </div>
              )}
          </div>

          {/* Rich Metadata, Provenance, Attribution & Legal Compliance Panel */}
          <div className="grid gap-4 border-t border-slate-800 bg-slate-900 p-4 sm:grid-cols-2 sm:p-5">
            {/* Left Column: Operational & Technical Details */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    camera.status === 'verified' || camera.status === 'dynamic'
                      ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                      : camera.status === 'external_only'
                      ? 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30'
                      : 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      camera.status === 'verified' || camera.status === 'dynamic'
                        ? 'bg-emerald-400'
                        : camera.status === 'external_only'
                        ? 'bg-sky-400'
                        : 'bg-rose-400'
                    }`}
                  />
                  {camera.status === 'verified'
                    ? 'Verified Playable'
                    : camera.status === 'dynamic'
                    ? 'Live Open-API Resolved'
                    : camera.status === 'external_only'
                    ? 'Official External Link'
                    : 'Operator Outage'}
                </span>

                <span
                  data-testid="verification-level-badge"
                  className="inline-flex items-center gap-1 rounded-full bg-teal-500/15 px-2.5 py-0.5 text-xs font-medium text-teal-300 ring-1 ring-teal-500/30"
                >
                  <CheckCircle2 className="h-3 w-3" />
                  {VERIFICATION_LEVEL_LABELS[verificationLevel]}
                </span>

                <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-300">
                  {PLAYBACK_LABELS[camera.playbackType]}
                </span>

                <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-300">
                  {CATEGORY_LABELS[camera.category]}
                </span>

                {dimensions && (
                  <span className="rounded-full bg-slate-800 px-2.5 py-0.5 font-mono text-[11px] text-slate-300">
                    {dimensions.w}×{dimensions.h}
                  </span>
                )}
              </div>

              {camera.note && (
                <p className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-300">
                  {camera.note}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                {lastFrameLoadedAt && (
                  <span
                    data-testid="last-refresh-status"
                    className="inline-flex items-center gap-1 text-sky-300"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Updated {formatRefreshTimestampUtc(lastFrameLoadedAt)}
                  </span>
                )}

                {camera.playbackType === 'mp4' && !useFallbackImage && (
                  <span className="text-purple-300">
                    {supportsTimedClipRefresh
                      ? `Auto-refreshing clip every ${Math.round(baseRefreshSec / 60)}m`
                      : 'Looping clip (no timed upstream refresh)'}
                  </span>
                )}

                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-slate-500" />
                  Last verified:{' '}
                  <span className="text-slate-200">
                    {new Date(
                      resolvedTimestamp || camera.lastVerifiedAt || camera.verifiedAt
                    ).toUTCString()}
                  </span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onFlyToCamera(camera);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-sky-500/60 hover:text-white"
                >
                  <Navigation className="h-3.5 w-3.5 text-sky-400" />
                  Center on 3D Globe
                </button>

                <a
                  href={camera.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 ring-1 ring-sky-500/30 transition hover:bg-sky-500/25"
                >
                  Open Original Source Website
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            {/* Right Column: Source Attribution & Licence */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold uppercase tracking-wider text-slate-400">
                  Source &amp; Attribution
                </span>
                <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                  Zero Proxy · Keyless
                </span>
              </div>

              <dl className="mt-2 space-y-1.5 text-slate-300">
                <div>
                  <dt className="inline text-slate-500">Operator: </dt>
                  <dd className="inline font-medium text-slate-100">
                    {provider?.operator ?? camera.providerId}
                  </dd>
                </div>
                <div>
                  <dt className="inline text-slate-500">Attribution: </dt>
                  <dd className="inline">
                    {provider?.attribution ?? 'Official Public Operator'}
                  </dd>
                </div>
                <div>
                  <dt className="inline text-slate-500">Licence: </dt>
                  <dd className="inline">{provider?.license ?? 'Public Information'}</dd>
                </div>
                {provider && (
                  <div className="flex flex-wrap gap-3 pt-1">
                    <a
                      href={provider.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                    >
                      Provider Portal <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href={provider.termsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                    >
                      Licence &amp; Terms <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
              </dl>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
