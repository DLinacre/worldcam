/**
 * Official YouTube IFrame Player API integration & URL helpers (keyless, browser-side).
 */

export interface YTPlayerVideoData {
  video_id?: string;
  title?: string;
  author?: string;
  isLive?: boolean;
  isPlayable?: boolean;
}

export interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  getPlayerState: () => number;
  getCurrentTime: () => number;
  getDuration: () => number;
  getVideoData: () => YTPlayerVideoData;
  getIframe: () => HTMLIFrameElement;
  destroy: () => void;
}

export interface YTPlayerEvent {
  target: YTPlayerInstance;
  data: number;
}

export interface YTPlayerOptions {
  videoId: string;
  host?: string;
  width?: string | number;
  height?: string | number;
  playerVars?: Record<string, string | number>;
  events?: {
    onReady?: (event: YTPlayerEvent) => void;
    onStateChange?: (event: YTPlayerEvent) => void;
    onError?: (event: YTPlayerEvent) => void;
  };
}

export interface YTNamespace {
  Player: new (element: HTMLElement | string, options: YTPlayerOptions) => YTPlayerInstance;
  PlayerState: {
    UNSTARTED: -1;
    ENDED: 0;
    PLAYING: 1;
    PAUSED: 2;
    BUFFERING: 3;
    CUED: 5;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export function extractYouTubeVideoId(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'youtu.be' ||
      host.endsWith('.youtu.be')
    ) {
      const slug = parsed.pathname.split('/').filter(Boolean)[0];
      return slug && /^[A-Za-z0-9_-]{11}$/.test(slug) ? slug : null;
    }
    if (
      host.includes('youtube.com') ||
      host.includes('youtube-nocookie.com')
    ) {
      if (parsed.pathname.startsWith('/embed/') || parsed.pathname.startsWith('/live/')) {
        const seg = parsed.pathname.split('/').filter(Boolean)[1];
        return seg && /^[A-Za-z0-9_-]{11}$/.test(seg) ? seg : null;
      }
      const v = parsed.searchParams.get('v');
      return v && /^[A-Za-z0-9_-]{11}$/.test(v) ? v : null;
    }
    return null;
  } catch {
    return null;
  }
}

export function describeYouTubePlayerError(errorCode: number): string {
  switch (errorCode) {
    case 2:
      return 'YouTube rejected this video identifier as invalid (error 2).';
    case 5:
      return 'The YouTube HTML5 video player encountered a playback error (error 5).';
    case 100:
      return 'This YouTube live stream was removed, ended, or marked private by its operator (error 100).';
    case 101:
    case 150:
    case 153:
      return `The stream owner has disabled third-party embedded playback on YouTube (error ${errorCode}). You can watch directly on the official YouTube page.`;
    default:
      return `YouTube player reported playback error (${errorCode}).`;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

export function loadYouTubeIframeApi(timeoutMs = 10000): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('YouTube IFrame API requires a browser window.'));
  }
  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) {
    return ytApiPromise;
  }

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      ytApiPromise = null;
      reject(new Error('Timed out loading YouTube IFrame Player API.'));
    }, timeoutMs);

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      try {
        prevReady?.();
      } catch {
        // Ignore prior callback error
      }
      if (!settled && window.YT && typeof window.YT.Player === 'function') {
        settled = true;
        window.clearTimeout(timer);
        resolve(window.YT);
      }
    };

    const existingScript = document.querySelector(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existingScript) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          ytApiPromise = null;
          reject(new Error('Failed to load https://www.youtube.com/iframe_api'));
        }
      };
      document.head.appendChild(tag);
    }
  });

  return ytApiPromise;
}
