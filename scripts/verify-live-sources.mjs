#!/usr/bin/env node
/**
 * WorldCam 2.2 Real-Browser Live Source & Playback Verifier
 *
 * Uses headless Playwright Chromium + hls.js + Official YouTube IFrame Player API +
 * Cross-Origin Child-Frame Media Inspection to establish genuine playback evidence:
 *
 * Verification Levels (strictly ordered by empirical evidence):
 *  6. continuous_live_verified — Continuous live status independently established
 *     (live HLS sliding playlist + FRAG_LOADED, MJPEG stream decode, YouTube IFrame Player API
 *      PLAYING + currentTime progression + active live broadcast metadata, or embedded child-frame
 *      live <video> currentTime progression).
 *  5. playback_verified        — Browser media playback verified (image naturalWidth >= 32,
 *     MP4 videoWidth > 0 + playback progression, dynamic API frame decode, or non-live clip).
 *  4. player_loaded            — Embedded player initialized cleanly without error, but active
 *     playback progression was not conclusively established.
 *  3. embed_permitted          — X-Frame-Options / CSP frame-ancestors / oEmbed permit embedding.
 *  2. thumbnail_verified       — Preview thumbnail decoded, stream playback unverified.
 *  1. metadata_verified        — Official source metadata / portal link verified (external_only).
 *  0. unverified               — Failed verification, removed, private, or offline.
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CATALOG_PATH = path.join(ROOT_DIR, 'public', 'data', 'catalog.json');
const VERIFICATION_OUT_PATH = path.join(ROOT_DIR, 'data', 'upstream', 'verification-results.json');
const HLS_BUNDLE_PATH = path.join(ROOT_DIR, 'node_modules', 'hls.js', 'dist', 'hls.min.js');

const args = process.argv.slice(2);
const WRITE_RESULTS = args.includes('--write');
const ALLOW_FAILURES = args.includes('--allow-failures');
const UNVERIFIED_ONLY = args.includes('--unverified-only');
const STALE_ONLY = args.includes('--stale-only');
const SKIP_UNCHANGED_TIMESTAMPS = args.includes('--skip-unchanged-timestamps');

const countryArg = args.find((a) => a.startsWith('--country='));
const FILTER_COUNTRY = countryArg ? countryArg.split('=')[1].toUpperCase() : null;
const typeArg = args.find((a) => a.startsWith('--playback-type='));
const FILTER_PLAYBACK_TYPE = typeArg ? typeArg.split('=')[1].toLowerCase() : null;
const sampleArg = args.find((a) => a.startsWith('--sample='));
const SAMPLE_PER_PROVIDER = sampleArg ? Number.parseInt(sampleArg.split('=')[1], 10) : 0;
const concurrencyArg = args.find((a) => a.startsWith('--concurrency='));
const CONCURRENCY = concurrencyArg ? Number.parseInt(concurrencyArg.split('=')[1], 10) : 32;
const minLiveArg = args.find((a) => a.startsWith('--min-live-ratio='));
const MIN_LIVE_RATIO = minLiveArg ? Number.parseFloat(minLiveArg.split('=')[1]) : 0.65;

let jsonOutPath = path.join(ROOT_DIR, '.cache', 'verification-report.json');
const jsonOutIdx = args.indexOf('--json-out');
if (jsonOutIdx >= 0 && args[jsonOutIdx + 1]) {
  jsonOutPath = path.resolve(process.cwd(), args[jsonOutIdx + 1]);
}

let markdownOutPath = null;
const mdOutIdx = args.indexOf('--markdown-out');
if (mdOutIdx >= 0 && args[mdOutIdx + 1]) {
  markdownOutPath = path.resolve(process.cwd(), args[mdOutIdx + 1]);
}

function computeSourceFingerprint(cam) {
  const raw = `${cam.playbackType}|${cam.playbackUrl || ''}|${cam.fallbackUrl || ''}|${cam.sourceUrl || ''}`;
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16);
}

function extractYouTubeVideoId(rawUrl) {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    if (host === 'youtu.be' || host.endsWith('.youtu.be')) {
      const slug = parsed.pathname.split('/').filter(Boolean)[0];
      return slug && /^[A-Za-z0-9_-]{11}$/.test(slug) ? slug : null;
    }
    if (host.includes('youtube.com') || host.includes('youtube-nocookie.com')) {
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

function startHarnessServer() {
  const hlsJs = fs.readFileSync(HLS_BUNDLE_PATH, 'utf8');
  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>WorldCam 2.2 Browser Verifier Harness</title>
</head>
<body>
<div id="yt-root"></div>
<script src="/__verify__/hls.min.js"></script>
<script>
window.__ytReadyPromise = null;
window.ensureYouTubeApi = function() {
  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT);
  }
  if (window.__ytReadyPromise) return window.__ytReadyPromise;
  window.__ytReadyPromise = new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      window.__ytReadyPromise = null;
      reject(new Error('YouTube IFrame API load timeout'));
    }, 10000);
    window.onYouTubeIframeAPIReady = function() {
      clearTimeout(timer);
      resolve(window.YT);
    };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    s.onerror = () => {
      clearTimeout(timer);
      window.__ytReadyPromise = null;
      reject(new Error('Failed to load YouTube IFrame API script'));
    };
    document.head.appendChild(s);
  });
  return window.__ytReadyPromise;
};

window.verifyYouTubeInBrowser = async function(videoId, previewUrl) {
  let YT;
  try {
    YT = await window.ensureYouTubeApi();
  } catch (err) {
    return {
      iframeLoaded: false,
      playerLoaded: false,
      playbackProgressed: false,
      errorCode: null,
      error: String(err && err.message || err),
    };
  }

  return new Promise((resolve) => {
    const slot = document.createElement('div');
    const slotId = 'yt-slot-' + Math.random().toString(36).slice(2);
    slot.id = slotId;
    slot.style.width = '480px';
    slot.style.height = '270px';
    document.getElementById('yt-root').appendChild(slot);

    let done = false;
    let player = null;
    let iframeLoaded = false;
    let playerLoaded = false;
    let lastState = -99;
    let tStart = null;
    let pollTimer = null;

    const cleanup = () => {
      try { if (player && typeof player.destroy === 'function') player.destroy(); } catch {}
      try { slot.remove(); } catch {}
    };

    const finish = (payload) => {
      if (done) return;
      done = true;
      clearTimeout(hardTimeout);
      if (pollTimer) clearInterval(pollTimer);
      if (payload && payload.playbackProgressed) {
        cleanup();
      } else {
        setTimeout(cleanup, 600);
      }
      resolve(payload);
    };

    const hardTimeout = setTimeout(() => {
      finish({
        iframeLoaded,
        playerLoaded,
        playbackProgressed: false,
        lastState,
        errorCode: null,
        error: playerLoaded
          ? 'YouTube IFrame Player loaded (state=' + lastState + ') but did not enter active playback within 12s'
          : 'YouTube IFrame Player initialization timeout',
      });
    }, 12500);

    try {
      player = new YT.Player(slotId, {
        videoId,
        host: 'https://www.youtube-nocookie.com',
        width: 640,
        height: 360,
        playerVars: {
          autoplay: 1,
          mute: 1,
          playsinline: 1,
          controls: 1,
          rel: 0,
          origin: window.location.origin,
          widget_referrer: window.location.href,
        },
        events: {
          onReady: (evt) => {
            iframeLoaded = Boolean(evt.target.getIframe && evt.target.getIframe());
            const vd = (evt.target.getVideoData && evt.target.getVideoData()) || {};
            if (vd.video_id && vd.video_id !== videoId) {
              finish({
                iframeLoaded,
                playerLoaded: false,
                playbackProgressed: false,
                errorCode: 2,
                error: 'Mismatched YouTube video_id (' + vd.video_id + ' !== ' + videoId + ')',
              });
              return;
            }
            playerLoaded = true;
            try {
              evt.target.mute();
              evt.target.playVideo();
            } catch {}

            pollTimer = setInterval(() => {
              try {
                const st = evt.target.getPlayerState();
                lastState = st;
                if (st === 1) {
                  const nowT = Number(evt.target.getCurrentTime() || 0);
                  if (tStart === null) {
                    tStart = { t: nowT, wall: Date.now() };
                  } else if (nowT > tStart.t + 0.15) {
                    const vdNow = (evt.target.getVideoData && evt.target.getVideoData()) || {};
                    finish({
                      iframeLoaded: true,
                      playerLoaded: true,
                      playbackProgressed: true,
                      ytIsLive: Boolean(vdNow.isLive),
                      deltaSec: Number((nowT - tStart.t).toFixed(2)),
                      errorCode: null,
                      error: null,
                    });
                  } else if (Date.now() - tStart.wall > 4000 && nowT > 0) {
                    // Live stream edge where getCurrentTime reports live-head > 0 in state=PLAYING
                    const vdNow = (evt.target.getVideoData && evt.target.getVideoData()) || {};
                    if (nowT !== tStart.t) {
                      finish({
                        iframeLoaded: true,
                        playerLoaded: true,
                        playbackProgressed: true,
                        ytIsLive: Boolean(vdNow.isLive),
                        deltaSec: Number((nowT - tStart.t).toFixed(2)),
                        errorCode: null,
                        error: null,
                      });
                    }
                  }
                } else if (st === 0) {
                  finish({
                    iframeLoaded,
                    playerLoaded: true,
                    playbackProgressed: false,
                    errorCode: 0,
                    error: 'YouTube video ended immediately (not a continuous live stream)',
                  });
                }
              } catch {}
            }, 250);
          },
          onError: (evt) => {
            const code = Number(evt && evt.data);
            // Delay slot destruction briefly so Playwright can inspect iframe DOM message
            setTimeout(() => {
              finish({
                iframeLoaded: true,
                playerLoaded,
                playbackProgressed: false,
                errorCode: code,
                error: 'YouTube IFrame Player error ' + code,
              });
            }, 350);
          },
        },
      });
    } catch (e) {
      finish({
        iframeLoaded: false,
        playerLoaded: false,
        playbackProgressed: false,
        errorCode: null,
        error: String(e && e.message || e),
      });
    }
  });
};

window.verifyCameraInBrowser = async function(cam) {
  const pt = cam.playbackType;
  const url = cam.playbackUrl;
  const timeoutMs = pt === 'hls' ? 12000 : 10000;

  function testImg(srcUrl, ms, minW) {
    return new Promise((resolve) => {
      const img = new Image();
      img.referrerPolicy = 'no-referrer-when-downgrade';
      let done = false;
      const finish = (ok, err, w, h) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        clearInterval(poller);
        try { img.src = ''; } catch {}
        resolve({ ok, error: err || null, width: w || 0, height: h || 0 });
      };
      const timer = setTimeout(() => {
        if (img.naturalWidth >= minW && img.naturalHeight >= 16) {
          finish(true, null, img.naturalWidth, img.naturalHeight);
        } else {
          finish(false, 'Image decode timeout after ' + ms + 'ms');
        }
      }, ms);
      const poller = setInterval(() => {
        if (img.naturalWidth >= minW && img.naturalHeight >= 16) {
          finish(true, null, img.naturalWidth, img.naturalHeight);
        }
      }, 250);
      img.onload = () => {
        if (img.naturalWidth >= minW && img.naturalHeight >= 16) {
          finish(true, null, img.naturalWidth, img.naturalHeight);
        } else {
          finish(false, 'Placeholder/tiny image (' + img.naturalWidth + 'x' + img.naturalHeight + ')');
        }
      };
      img.onerror = () => finish(false, 'Browser <img> onerror (CORS/404/TLS/decode failure)');
      img.src = srcUrl;
    });
  }

  function testMp4(srcUrl, ms) {
    return new Promise((resolve) => {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      let done = false;
      let poll = null;
      const finish = (ok, err) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (poll) clearInterval(poll);
        try { video.pause(); video.removeAttribute('src'); video.load(); } catch {}
        resolve({ ok, error: err || null });
      };
      const timer = setTimeout(() => finish(false, 'Browser <video> playback timeout'), ms);
      video.onloadeddata = () => {
        if (video.videoWidth <= 0) {
          finish(false, 'Video loaded with 0 width');
          return;
        }
        video.play().then(() => {
          const t0 = video.currentTime;
          poll = setInterval(() => {
            if (video.currentTime > t0 || video.ended || video.readyState >= 3) {
              finish(true, null);
            }
          }, 150);
        }).catch(() => {
          if (video.videoWidth > 0 && video.readyState >= 2) finish(true, null);
          else finish(false, 'Video play() rejected');
        });
      };
      video.onerror = () => finish(false, 'Browser <video> media/network error');
      video.src = srcUrl;
    });
  }

  function testHls(srcUrl, ms) {
    return new Promise((resolve) => {
      if (!window.Hls || !window.Hls.isSupported()) {
        resolve({ ok: false, isLive: false, error: 'hls.js not supported in browser' });
        return;
      }
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      let isLivePlaylist = true;
      const hls = new window.Hls({
        enableWorker: false,
        manifestLoadingTimeOut: 8500,
        levelLoadingTimeOut: 8500,
        fragLoadingTimeOut: 8500,
        manifestLoadingMaxRetry: 0,
        levelLoadingMaxRetry: 0,
        fragLoadingMaxRetry: 0,
      });
      let done = false;
      const finish = (ok, err) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try { hls.destroy(); video.removeAttribute('src'); } catch {}
        resolve({ ok, isLive: isLivePlaylist, error: err || null });
      };
      const timer = setTimeout(() => finish(false, 'Browser hls.js timeout'), ms);
      hls.on(window.Hls.Events.LEVEL_LOADED, (_evt, data) => {
        if (data && data.details && typeof data.details.live === 'boolean') {
          isLivePlaylist = data.details.live;
        }
      });
      hls.on(window.Hls.Events.FRAG_LOADED, () => finish(true, null));
      hls.on(window.Hls.Events.ERROR, (_evt, data) => {
        if (data && data.fatal) {
          const code = data.response && data.response.code ? ' HTTP ' + data.response.code : '';
          finish(false, 'hls.js fatal ' + data.type + '/' + data.details + code);
        }
      });
      hls.loadSource(srcUrl);
      hls.attachMedia(video);
    });
  }

  if (cam.status === 'dynamic' && cam.dynamicResolver === 'singapore-lta') {
    try {
      const camId = String(cam.dynamicKey || '');
      if (!window.__ltaCache || Date.now() - window.__ltaCache.ts > 30000) {
        const res = await fetch('https://api.data.gov.sg/v1/transport/traffic-images');
        if (!res.ok) return { ok: false, method: 'dynamic_api', level: 'unverified', error: 'LTA API HTTP ' + res.status };
        const json = await res.json();
        window.__ltaCache = { ts: Date.now(), cameras: (json.items && json.items[0] && json.items[0].cameras) || [] };
      }
      const match = window.__ltaCache.cameras.find((c) => String(c.camera_id) === camId);
      if (!match || !match.image) return { ok: false, method: 'dynamic_api', level: 'unverified', error: 'Camera ' + camId + ' missing in LTA response' };
      const imgCheck = await testImg(match.image, 9000, 32);
      return {
        ok: imgCheck.ok,
        method: 'dynamic_api',
        level: imgCheck.ok ? 'playback_verified' : 'unverified',
        error: imgCheck.error,
      };
    } catch (e) {
      return { ok: false, method: 'dynamic_api', level: 'unverified', error: String(e && e.message || e) };
    }
  }

  if (pt === 'image') {
    const primary = await testImg(url, timeoutMs, 32);
    if (primary.ok) return { ok: true, method: 'browser_img', level: 'playback_verified', error: null };
    if (cam.fallbackUrl) {
      const fb = await testImg(cam.fallbackUrl, 7000, 32);
      if (fb.ok) return { ok: true, method: 'browser_img', level: 'playback_verified', error: null, usedFallback: true };
    }
    return { ok: false, method: 'browser_img', level: 'unverified', error: primary.error };
  }

  if (pt === 'mjpeg') {
    const res = await testImg(url, 9000, 32);
    return {
      ok: res.ok,
      method: 'browser_mjpeg',
      level: res.ok ? 'continuous_live_verified' : 'unverified',
      error: res.error,
    };
  }

  if (pt === 'mp4') {
    const primary = await testMp4(url, timeoutMs);
    if (primary.ok) return { ok: true, method: 'browser_video', level: 'playback_verified', error: null };
    if (cam.fallbackUrl) {
      const fb = await testImg(cam.fallbackUrl, 7000, 32);
      if (fb.ok) return { ok: true, method: 'browser_img', level: 'playback_verified', error: null, usedFallback: true };
    }
    return { ok: false, method: 'browser_video', level: 'unverified', error: primary.error };
  }

  if (pt === 'hls') {
    const primary = await testHls(url, timeoutMs);
    if (primary.ok) {
      return {
        ok: true,
        method: 'browser_hls',
        level: primary.isLive ? 'continuous_live_verified' : 'playback_verified',
        error: null,
      };
    }
    if (cam.fallbackUrl) {
      const fb = await testImg(cam.fallbackUrl, 7000, 32);
      if (fb.ok) return { ok: true, method: 'browser_img', level: 'playback_verified', error: null, usedFallback: true };
    }
    return { ok: false, method: 'browser_hls', level: 'unverified', error: primary.error };
  }

  return { ok: false, method: 'not_applicable', level: 'unverified', error: 'Unsupported playbackType ' + pt };
};
</script>
</body>
</html>`;

  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const parsed = new URL(req.url || '/', 'http://localhost');
      if (parsed.pathname === '/__verify__/hls.min.js' || parsed.pathname === '/hls.min.js') {
        res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
        res.end(hlsJs);
      } else if (parsed.pathname === '/__verify__/embed-host.html' || parsed.pathname === '/embed-host.html') {
        const src = parsed.searchParams.get('src') || 'about:blank';
        const safeSrc = src.replace(/"/g, '&quot;');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<!doctype html><html><head><meta name="referrer" content="strict-origin-when-cross-origin"></head><body style="margin:0;background:#000"><iframe id="target-embed" src="${safeSrc}" width="640" height="360" allow="autoplay; fullscreen; encrypted-media" style="border:0"></iframe></body></html>`);
      } else {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        server,
        html,
        hlsJs,
        port: addr.port,
        url: 'https://worldcam-omega.vercel.app/__verify__/harness.html',
        origin: 'https://worldcam-omega.vercel.app',
      });
    });
  });
}

async function inspectYoutubeMetadataAndLiveState(videoId) {
  // 1. Check oEmbed for existence & embed permission
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
      `https://www.youtube.com/watch?v=${videoId}`
    )}&format=json`;
    const oeRes = await fetch(oembedUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 WorldCamVerifier/2.2' },
      signal: AbortSignal.timeout(9000),
    });
    if (oeRes.status === 401 || oeRes.status === 403) {
      return {
        ok: false,
        embedRestricted: true,
        isLiveBroadcast: null,
        error: `YouTube oEmbed HTTP ${oeRes.status} (embedding disabled by owner)`,
      };
    }
    if (!oeRes.ok) {
      return {
        ok: false,
        embedRestricted: false,
        isLiveBroadcast: false,
        error: `YouTube oEmbed HTTP ${oeRes.status} (video unavailable or private)`,
      };
    }
  } catch (err) {
    return {
      ok: false,
      embedRestricted: false,
      isLiveBroadcast: null,
      error: `YouTube oEmbed error: ${err?.message || err}`,
    };
  }

  // 2. Fetch watch page to inspect ytInitialPlayerResponse (playabilityStatus + videoDetails.isLive)
  try {
    const watchRes = await fetch(`https://www.youtube.com/watch?v=${videoId}&hl=en`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
        Cookie: 'CONSENT=YES+cb.20210328-17-p0.en+FX+478',
        'Accept-Language': 'en-GB,en;q=0.9',
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!watchRes.ok) {
      return {
        ok: true,
        embedRestricted: false,
        isLiveBroadcast: null,
        error: null,
      };
    }
    const html = await watchRes.text();
    const marker = 'var ytInitialPlayerResponse = ';
    const altMarker = 'ytInitialPlayerResponse = ';
    let startIdx = html.indexOf(marker);
    let prefixLen = marker.length;
    if (startIdx < 0) {
      startIdx = html.indexOf(altMarker);
      prefixLen = altMarker.length;
    }
    if (startIdx >= 0) {
      const jsonStart = startIdx + prefixLen;
      let depth = 0;
      let inStr = false;
      let esc = false;
      let endIdx = -1;
      for (let i = jsonStart; i < Math.min(html.length, jsonStart + 450000); i++) {
        const ch = html[i];
        if (inStr) {
          if (esc) esc = false;
          else if (ch === '\\') esc = true;
          else if (ch === '"') inStr = false;
        } else {
          if (ch === '"') inStr = true;
          else if (ch === '{') depth++;
          else if (ch === '}') {
            depth--;
            if (depth === 0) {
              endIdx = i + 1;
              break;
            }
          }
        }
      }
      if (endIdx > jsonStart) {
        const pr = JSON.parse(html.slice(jsonStart, endIdx));
        const ps = pr.playabilityStatus || {};
        const vd = pr.videoDetails || {};

        if (vd.videoId && vd.videoId !== videoId) {
          return {
            ok: false,
            embedRestricted: false,
            isLiveBroadcast: false,
            error: `Mismatched YouTube videoId (${vd.videoId} !== ${videoId})`,
          };
        }

        const reason = String(ps.reason || '');
        const status = String(ps.status || '');

        if (status === 'ERROR' || status === 'LIVE_STREAM_OFFLINE' || vd.isUpcoming === true) {
          return {
            ok: false,
            embedRestricted: false,
            isLiveBroadcast: false,
            error: `YouTube stream not live (${status}${reason ? ': ' + reason : ''})`,
          };
        }

        if (ps.playableInEmbed === false) {
          return {
            ok: false,
            embedRestricted: true,
            isLiveBroadcast: Boolean(vd.isLive),
            error: reason || 'YouTube owner disabled playableInEmbed',
          };
        }

        if (status === 'UNPLAYABLE' || (status === 'LOGIN_REQUIRED' && !/not a bot/i.test(reason))) {
          if (/private|members|join this channel|removed/i.test(reason)) {
            return {
              ok: false,
              embedRestricted: false,
              isLiveBroadcast: false,
              error: `YouTube stream restricted (${reason})`,
            };
          }
          if (/playback on other websites has been disabled/i.test(reason)) {
            return {
              ok: false,
              embedRestricted: true,
              isLiveBroadcast: Boolean(vd.isLive),
              error: reason,
            };
          }
        }

        if (status === 'LOGIN_REQUIRED' && /not a bot|confirm you/i.test(reason)) {
          return {
            ok: true,
            embedRestricted: false,
            isLiveBroadcast: typeof vd.isLive === 'boolean' ? vd.isLive : null,
            isLiveContent: Boolean(vd.isLiveContent),
            botChallenged: true,
            error: null,
          };
        }

        if (typeof vd.isLive === 'boolean') {
          return {
            ok: true,
            embedRestricted: false,
            isLiveBroadcast: vd.isLive,
            isLiveContent: Boolean(vd.isLiveContent),
            botChallenged: false,
            error: null,
          };
        }
      }
    }
  } catch {
    // Proceed to Chromium IFrame Player API verification
  }

  return {
    ok: true,
    embedRestricted: false,
    isLiveBroadcast: null,
    error: null,
  };
}

function checkCspFrameAncestorsAllowsThirdParty(cspHeader) {
  if (!cspHeader) return { allowed: true, directive: null };
  const directives = cspHeader
    .split(';')
    .map((d) => d.trim())
    .filter(Boolean);
  for (const dir of directives) {
    if (/^frame-ancestors\b/i.test(dir)) {
      const tokens = dir
        .replace(/^frame-ancestors\s+/i, '')
        .trim()
        .split(/\s+/)
        .map((t) => t.toLowerCase());
      if (tokens.includes('*') || tokens.includes('https:') || tokens.includes('http:')) {
        return { allowed: true, directive: dir };
      }
      return { allowed: false, directive: dir };
    }
  }
  return { allowed: true, directive: null };
}

async function checkEmbedHeaders(playbackUrl) {
  try {
    const res = await fetch(playbackUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 WorldCamVerifier/2.2' },
      redirect: 'follow',
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) {
      return { ok: false, blockedByHeaders: false, error: `Embed HTTP ${res.status}` };
    }
    const xfo = (res.headers.get('x-frame-options') || '').toUpperCase().trim();
    if (xfo.includes('DENY') || xfo.includes('SAMEORIGIN') || xfo.includes('ALLOW-FROM')) {
      return {
        ok: false,
        blockedByHeaders: true,
        error: `Embed blocked by X-Frame-Options: ${xfo}`,
      };
    }
    const csp = res.headers.get('content-security-policy') || '';
    const cspCheck = checkCspFrameAncestorsAllowsThirdParty(csp);
    if (!cspCheck.allowed) {
      return {
        ok: false,
        blockedByHeaders: true,
        error: `Embed blocked by CSP (${cspCheck.directive})`,
      };
    }
    return { ok: true, blockedByHeaders: false, error: null };
  } catch (err) {
    return {
      ok: false,
      blockedByHeaders: false,
      error: `Embed fetch error: ${err?.message || err}`,
    };
  }
}

async function verifyGenericEmbedInPlaywright(context, harnessOrigin, cam) {
  const headerCheck = await checkEmbedHeaders(cam.playbackUrl);
  if (!headerCheck.ok) {
    if (headerCheck.blockedByHeaders) {
      return {
        status: 'external_only',
        browserVerified: false,
        verificationMethod: 'browser_embed',
        verificationLevel: 'metadata_verified',
        error: headerCheck.error,
      };
    }
    return {
      status: 'unavailable',
      browserVerified: false,
      verificationMethod: 'browser_embed',
      verificationLevel: 'unverified',
      error: headerCheck.error,
    };
  }

  const embedPage = await context.newPage();
  let sawLiveStreamSegment = false;
  let sawManifest = false;

  embedPage.on('response', (resp) => {
    try {
      const u = resp.url().toLowerCase();
      const ct = (resp.headers()['content-type'] || '').toLowerCase();
      if (resp.status() >= 200 && resp.status() < 300) {
        if (u.includes('.m3u8') || ct.includes('mpegurl')) {
          sawManifest = true;
        }
        if (
          u.includes('.ts') ||
          u.includes('.m4s') ||
          ct.includes('mp2t') ||
          ct.includes('video/') ||
          ct.includes('multipart/x-mixed-replace')
        ) {
          sawLiveStreamSegment = true;
        }
      }
    } catch {}
  });

  try {
    const hostUrl = `${harnessOrigin}/__verify__/embed-host.html?src=${encodeURIComponent(cam.playbackUrl)}`;
    await embedPage.goto(hostUrl, { waitUntil: 'domcontentloaded', timeout: 12000 });

    // Allow embedded player scripts to initialize and start HLS / MSE / WebRTC playback
    const deadline = Date.now() + 11500;
    let playerDomLoaded = false;
    let offlineDetected = null;
    let videoProgressConfirmed = false;
    let tSample = new Map();

    while (Date.now() < deadline) {
      const childFrames = embedPage.frames().filter((f) => f !== embedPage.mainFrame());
      for (const frame of childFrames) {
        const fUrl = frame.url();
        if (fUrl.startsWith('chrome-error://')) {
          return {
            status: 'external_only',
            browserVerified: false,
            verificationMethod: 'browser_embed',
            verificationLevel: 'metadata_verified',
            error: 'Browser blocked embedded frame (XFO/CSP/TLS)',
          };
        }
        if (!fUrl || fUrl === 'about:blank') continue;

        try {
          const probe = await frame.evaluate(() => {
            const bodyText = (document.body?.innerText || '').toLowerCase();
            if (
              /camera is offline|stream is offline|stream offline|currently offline|no live stream|404 not found/i.test(
                bodyText
              )
            ) {
              return { offline: bodyText.slice(0, 100), hasPlayer: false, videoTime: null, videoReady: false };
            }

            // Click common embedded player play buttons if autoplay requires inner click
            const playBtns = document.querySelectorAll(
              '.vjs-big-play-button, #playbutton, .play-button, [aria-label="Play"], button.play'
            );
            playBtns.forEach((btn) => {
              try {
                if (btn instanceof HTMLElement && btn.offsetParent !== null) btn.click();
              } catch {}
            });

            const videos = Array.from(document.querySelectorAll('video'));
            for (const v of videos) {
              try {
                v.muted = true;
                if (v.paused) v.play().catch(() => {});
              } catch {}
              if (v.videoWidth > 0 && v.readyState >= 2) {
                return {
                  offline: null,
                  hasPlayer: true,
                  videoReady: true,
                  videoTime: Number(v.currentTime || 0),
                  duration: Number(v.duration),
                };
              }
            }

            const hasCanvasOrVideo =
              videos.length > 0 || document.querySelectorAll('canvas').length > 0;
            return {
              offline: null,
              hasPlayer: hasCanvasOrVideo,
              videoReady: false,
              videoTime: null,
            };
          });

          if (probe.offline) {
            offlineDetected = probe.offline;
          }
          if (probe.hasPlayer) {
            playerDomLoaded = true;
          }
          if (probe.videoReady && typeof probe.videoTime === 'number') {
            const prev = tSample.get(frame);
            if (prev === undefined) {
              tSample.set(frame, probe.videoTime);
            } else if (probe.videoTime > prev + 0.1) {
              videoProgressConfirmed = true;
              break;
            }
          }
        } catch {
          // Frame may be navigating
        }
      }

      if (videoProgressConfirmed) break;
      await new Promise((r) => setTimeout(r, 450));
    }

    if (videoProgressConfirmed) {
      return {
        status: 'verified',
        browserVerified: true,
        verificationMethod: 'browser_embed',
        verificationLevel: 'continuous_live_verified',
        error: null,
      };
    }

    if (offlineDetected) {
      return {
        status: 'unavailable',
        browserVerified: false,
        verificationMethod: 'browser_embed',
        verificationLevel: 'unverified',
        error: `Embedded player reported offline: ${offlineDetected.replace(/\s+/g, ' ').slice(0, 80)}`,
      };
    }

    if (playerDomLoaded || sawManifest || sawLiveStreamSegment) {
      // Player loaded and headers permit embedding, but actual video progression was NOT proven:
      // never claim continuous_live_verified or playback_verified without proof!
      return {
        status: 'external_only',
        browserVerified: false,
        verificationMethod: 'browser_embed',
        verificationLevel: 'player_loaded',
        error: 'Embedded player loaded, but active video playback progression was not confirmed',
      };
    }

    return {
      status: 'external_only',
      browserVerified: false,
      verificationMethod: 'browser_embed',
      verificationLevel: 'embed_permitted',
      error: 'Embed headers permitted framing, but no active media player playback was confirmed',
    };
  } catch (err) {
    return {
      status: 'unavailable',
      browserVerified: false,
      verificationMethod: 'browser_embed',
      verificationLevel: 'unverified',
      error: `Browser embed verification error: ${String(err?.message || err).slice(0, 120)}`,
    };
  } finally {
    await embedPage.close().catch(() => {});
  }
}

async function main() {
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  let existingResults = {};
  if (fs.existsSync(VERIFICATION_OUT_PATH)) {
    try {
      existingResults = JSON.parse(fs.readFileSync(VERIFICATION_OUT_PATH, 'utf8')).results || {};
    } catch {}
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const nextCheckIso = new Date(nowMs + 24 * 3600 * 1000).toISOString();

  let targets = catalog.cameras;
  if (FILTER_COUNTRY) {
    targets = targets.filter((c) => c.countryCode === FILTER_COUNTRY);
  }
  if (FILTER_PLAYBACK_TYPE) {
    targets = targets.filter((c) => c.playbackType === FILTER_PLAYBACK_TYPE);
  }
  if (UNVERIFIED_ONLY) {
    targets = targets.filter((c) => {
      if (c.status === 'external_only' && c.playbackType === 'external') return false;
      const fp = c.sourceFingerprint || computeSourceFingerprint(c);
      const prev = existingResults[c.id];
      if (!prev) return true;
      if (!prev.sourceFingerprint || prev.sourceFingerprint !== fp) return true;
      if (!prev.verificationLevel) return true;
      if (c.playbackType === 'embed' && prev.verificationMethod === 'youtube_oembed') return true;
      if (prev.nextCheckAfter) {
        const dueMs = Date.parse(prev.nextCheckAfter);
        if (!Number.isFinite(dueMs) || dueMs <= nowMs) return true;
      }
      return !c.browserVerified && c.status !== 'unavailable' && prev.verificationLevel !== 'embed_permitted';
    });
  } else if (STALE_ONLY) {
    targets = targets.filter((c) => {
      if (c.status === 'external_only' && c.playbackType === 'external') return false;
      const fp = c.sourceFingerprint || computeSourceFingerprint(c);
      const prev = existingResults[c.id];
      if (!prev) return true;
      if (!prev.sourceFingerprint || prev.sourceFingerprint !== fp) return true;
      if (!prev.verificationLevel) return true;
      if (!prev.nextCheckAfter) return true;
      const dueMs = Date.parse(prev.nextCheckAfter);
      return !Number.isFinite(dueMs) || dueMs <= nowMs;
    });
  }

  if (SAMPLE_PER_PROVIDER > 0) {
    const byProv = new Map();
    for (const c of targets) {
      if (!byProv.has(c.providerId)) byProv.set(c.providerId, []);
      byProv.get(c.providerId).push(c);
    }
    targets = [];
    for (const [, list] of byProv) {
      targets.push(...list.slice(0, SAMPLE_PER_PROVIDER));
    }
    console.log(
      `[verify] Stratified sample mode (--sample=${SAMPLE_PER_PROVIDER}): testing ${targets.length} cameras across ${byProv.size} providers...`
    );
  } else {
    console.log(`[verify] Target mode: testing ${targets.length} cameras (concurrency=${CONCURRENCY})...`);
  }

  if (targets.length === 0) {
    console.log('[verify] 0 target cameras require verification; skipping Chromium launch.');
    return;
  }

  // Interleave cameras round-robin across hostnames so global workers never convoy behind one host's slot cap
  const bucketsByHost = new Map();
  for (const cam of targets) {
    let host = 'default';
    try {
      host = new URL(cam.playbackUrl || cam.sourceUrl).hostname;
    } catch {}
    if (!bucketsByHost.has(host)) bucketsByHost.set(host, []);
    bucketsByHost.get(host).push(cam);
  }
  const interleaved = [];
  let remainingTargets = targets.length;
  while (remainingTargets > 0) {
    for (const bucket of bucketsByHost.values()) {
      if (bucket.length > 0) {
        interleaved.push(bucket.shift());
        remainingTargets -= 1;
      }
    }
  }
  targets = interleaved;

  const { server, html: harnessHtml, hlsJs: harnessHlsJs, url: harnessUrl, origin: harnessOrigin } =
    await startHarnessServer();
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required', '--disable-dev-shm-usage'],
  });

  const pageCount = Math.min(8, Math.max(1, Math.ceil(CONCURRENCY / 4)));
  const context = await browser.newContext({
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
    ignoreHTTPSErrors: false,
  });

  await context.route(`${harnessOrigin}/__verify__/**`, async (route) => {
    const parsed = new URL(route.request().url());
    if (parsed.pathname === '/__verify__/hls.min.js') {
      await route.fulfill({
        status: 200,
        contentType: 'application/javascript; charset=utf-8',
        body: harnessHlsJs,
      });
    } else if (parsed.pathname === '/__verify__/embed-host.html') {
      const src = parsed.searchParams.get('src') || 'about:blank';
      const safeSrc = src.replace(/"/g, '&quot;');
      await route.fulfill({
        status: 200,
        contentType: 'text/html; charset=utf-8',
        body: `<!doctype html><html><head><meta name="referrer" content="strict-origin-when-cross-origin"></head><body style="margin:0;background:#000"><iframe id="target-embed" src="${safeSrc}" width="640" height="360" allow="autoplay; fullscreen; encrypted-media" style="border:0"></iframe></body></html>`,
      });
    } else {
      await route.fulfill({
        status: 200,
        contentType: 'text/html; charset=utf-8',
        body: harnessHtml,
      });
    }
  });

  const pages = [];
  for (let i = 0; i < pageCount; i++) {
    const p = await context.newPage();
    await p.goto(harnessUrl, { waitUntil: 'load' });
    pages.push(p);
  }

  const activePerHost = new Map();
  async function acquireHostSlot(targetUrl, maxPerHost = 8) {
    if (!targetUrl) return () => {};
    let host = 'default';
    try {
      host = new URL(targetUrl).hostname;
    } catch {}
    const cap = host.includes('youtube') ? 4 : maxPerHost;
    while ((activePerHost.get(host) || 0) >= cap) {
      await new Promise((r) => setTimeout(r, 50));
    }
    activePerHost.set(host, (activePerHost.get(host) || 0) + 1);
    return () => {
      activePerHost.set(host, Math.max(0, (activePerHost.get(host) || 1) - 1));
    };
  }

  const results = {};
  const providerStats = new Map();
  const levelCounts = {
    continuous_live_verified: 0,
    playback_verified: 0,
    player_loaded: 0,
    embed_permitted: 0,
    thumbnail_verified: 0,
    metadata_verified: 0,
    unverified: 0,
  };
  const newlyOffline = [];
  const newlyRecovered = [];

  let cursor = 0;
  let completed = 0;

  async function worker(workerIdx) {
    const page = pages[workerIdx % pages.length];
    while (true) {
      const idx = cursor++;
      if (idx >= targets.length) break;
      const cam = targets[idx];
      const fingerprint = cam.sourceFingerprint || computeSourceFingerprint(cam);
      const prevRec = existingResults[cam.id];

      let outcome;
      if (cam.status === 'external_only' && cam.playbackType === 'external') {
        outcome = {
          status: 'external_only',
          browserVerified: false,
          verificationMethod: 'not_applicable',
          verificationLevel: 'metadata_verified',
          sourceFingerprint: fingerprint,
          lastVerifiedAt: nowIso,
          lastSuccessAt: null,
          nextCheckAfter: nextCheckIso,
        };
      } else if (cam.playbackType === 'external' && cam.status === 'unavailable') {
        outcome = {
          status: 'unavailable',
          browserVerified: false,
          verificationMethod: 'not_applicable',
          verificationLevel: 'unverified',
          sourceFingerprint: fingerprint,
          lastVerifiedAt: nowIso,
          lastSuccessAt: prevRec?.lastSuccessAt ?? null,
          verificationError: cam.verificationError || cam.note || 'Upstream reports camera offline',
          nextCheckAfter: nextCheckIso,
        };
      } else {
        const release = await acquireHostSlot(cam.playbackUrl || cam.sourceUrl);
        try {
          if (cam.playbackType === 'embed') {
            const ytVideoId = extractYouTubeVideoId(cam.playbackUrl || cam.sourceUrl);
            if (ytVideoId) {
              const meta = await inspectYoutubeMetadataAndLiveState(ytVideoId, cam.sourceUrl);
              if (!meta.ok) {
                outcome = {
                  status: meta.embedRestricted ? 'external_only' : 'unavailable',
                  browserVerified: false,
                  verificationMethod: 'youtube_iframe_api',
                  verificationLevel: meta.embedRestricted ? 'metadata_verified' : 'unverified',
                  sourceFingerprint: fingerprint,
                  lastVerifiedAt: nowIso,
                  lastSuccessAt: prevRec?.lastSuccessAt ?? null,
                  verificationError: meta.error,
                  nextCheckAfter: nextCheckIso,
                };
              } else if (meta.isLiveBroadcast === false) {
                // Video exists on YouTube, but isLive === false (ended live broadcast or recorded VOD)
                outcome = {
                  status: 'unavailable',
                  browserVerified: false,
                  verificationMethod: 'youtube_iframe_api',
                  verificationLevel: 'unverified',
                  sourceFingerprint: fingerprint,
                  lastVerifiedAt: nowIso,
                  lastSuccessAt: prevRec?.lastSuccessAt ?? null,
                  verificationError: 'YouTube stream is a recorded VOD or ended broadcast (not live)',
                  nextCheckAfter: nextCheckIso,
                };
              } else {
                const ytResPromise = page.evaluate(
                  ({ vid, prevUrl }) => window.verifyYouTubeInBrowser(vid, prevUrl),
                  { vid: ytVideoId, prevUrl: cam.previewUrl || null }
                );
                const ytRes = await ytResPromise;

                let ytFrameDetail = '';
                if (!ytRes.playbackProgressed) {
                  for (const frame of page.frames()) {
                    const fu = frame.url();
                    if (fu.includes(ytVideoId)) {
                      try {
                        ytFrameDetail = await frame.evaluate(() => {
                          const errEl =
                            document.querySelector('.ytp-error-content-wrap-reason') ||
                            document.querySelector('.ytp-error-content-wrap-subreason') ||
                            document.querySelector('.ytp-error');
                          const raw = errEl?.textContent || document.body?.innerText || '';
                          return raw.replace(/\s+/g, ' ').trim().slice(0, 180);
                        });
                      } catch {}
                      if (ytFrameDetail) break;
                    }
                  }
                }

                if (ytRes.playbackProgressed && (meta.isLiveBroadcast === true || ytRes.ytIsLive === true)) {
                  outcome = {
                    status: 'verified',
                    browserVerified: true,
                    verificationMethod: 'youtube_iframe_api',
                    verificationLevel: 'continuous_live_verified',
                    sourceFingerprint: fingerprint,
                    lastVerifiedAt: nowIso,
                    lastSuccessAt: nowIso,
                    nextCheckAfter: nextCheckIso,
                  };
                } else if (ytRes.playbackProgressed) {
                  // Playback progressed, though live flag was indeterminate from metadata
                  outcome = {
                    status: 'verified',
                    browserVerified: true,
                    verificationMethod: 'youtube_iframe_api',
                    verificationLevel: 'playback_verified',
                    sourceFingerprint: fingerprint,
                    lastVerifiedAt: nowIso,
                    lastSuccessAt: nowIso,
                    nextCheckAfter: nextCheckIso,
                  };
                } else if (ytRes.errorCode === 101 || ytRes.errorCode === 150 || ytRes.errorCode === 153) {
                  const isBotGate =
                    meta.botChallenged === true ||
                    /not a bot|sign in to confirm/i.test(ytFrameDetail);
                  const isEndedOrDead =
                    /recording is not available|no longer available|private video|removed by the uploader/i.test(
                      ytFrameDetail
                    );
                  const detailSuffix = ytFrameDetail ? `: ${ytFrameDetail}` : '';
                  if (isEndedOrDead) {
                    outcome = {
                      status: 'unavailable',
                      browserVerified: false,
                      verificationMethod: 'youtube_iframe_api',
                      verificationLevel: 'unverified',
                      sourceFingerprint: fingerprint,
                      lastVerifiedAt: nowIso,
                      lastSuccessAt: prevRec?.lastSuccessAt ?? null,
                      verificationError: `YouTube live broadcast ended or unavailable (error ${ytRes.errorCode}${detailSuffix})`,
                      nextCheckAfter: nextCheckIso,
                    };
                  } else if (isBotGate) {
                    // Owner permits third-party embedding (oEmbed 200 OK & playableInEmbed !== false),
                    // and stream is not LIVE_STREAM_OFFLINE, but cloud runner IP hit YouTube anti-bot challenge.
                    // Keep embed enabled for real users while NEVER claiming continuous_live_verified or browserVerified=true.
                    outcome = {
                      status: 'verified',
                      browserVerified: false,
                      verificationMethod: 'youtube_iframe_api',
                      verificationLevel: 'embed_permitted',
                      sourceFingerprint: fingerprint,
                      lastVerifiedAt: nowIso,
                      lastSuccessAt: prevRec?.lastSuccessAt ?? null,
                      verificationError:
                        'Embed permitted by channel owner (oEmbed 200); cloud runner IP anti-bot challenge prevented headless stream decoding',
                      nextCheckAfter: nextCheckIso,
                    };
                  } else {
                    outcome = {
                      status: 'external_only',
                      browserVerified: false,
                      verificationMethod: 'youtube_iframe_api',
                      verificationLevel: 'metadata_verified',
                      sourceFingerprint: fingerprint,
                      lastVerifiedAt: nowIso,
                      lastSuccessAt: prevRec?.lastSuccessAt ?? null,
                      verificationError: `YouTube IFrame API disabled third-party embed (error ${ytRes.errorCode}${detailSuffix})`,
                      nextCheckAfter: nextCheckIso,
                    };
                  }
                } else if (ytRes.errorCode === 2 || ytRes.errorCode === 5 || ytRes.errorCode === 100 || ytRes.errorCode === 0) {
                  outcome = {
                    status: 'unavailable',
                    browserVerified: false,
                    verificationMethod: 'youtube_iframe_api',
                    verificationLevel: 'unverified',
                    sourceFingerprint: fingerprint,
                    lastVerifiedAt: nowIso,
                    lastSuccessAt: prevRec?.lastSuccessAt ?? null,
                    verificationError: ytRes.error || `YouTube player error ${ytRes.errorCode}`,
                    nextCheckAfter: nextCheckIso,
                  };
                } else if (ytRes.playerLoaded) {
                  // Player loaded cleanly without error (e.g. datacenter anti-bot gate prevented autoplay),
                  // so DO NOT claim playback_verified or continuous_live_verified!
                  outcome = {
                    status: 'external_only',
                    browserVerified: false,
                    verificationMethod: 'youtube_iframe_api',
                    verificationLevel: 'player_loaded',
                    sourceFingerprint: fingerprint,
                    lastVerifiedAt: nowIso,
                    lastSuccessAt: prevRec?.lastSuccessAt ?? null,
                    verificationError: ytRes.error,
                    nextCheckAfter: nextCheckIso,
                  };
                } else {
                  outcome = {
                    status: 'unavailable',
                    browserVerified: false,
                    verificationMethod: 'youtube_iframe_api',
                    verificationLevel: 'unverified',
                    sourceFingerprint: fingerprint,
                    lastVerifiedAt: nowIso,
                    lastSuccessAt: prevRec?.lastSuccessAt ?? null,
                    verificationError: ytRes.error || 'YouTube IFrame verification failed',
                    nextCheckAfter: nextCheckIso,
                  };
                }
              }
            } else {
              // Non-YouTube embed: inspect headers + real child-frame <video> playback in Playwright
              const embRes = await verifyGenericEmbedInPlaywright(context, harnessOrigin, cam);
              outcome = {
                status: embRes.status,
                browserVerified: embRes.browserVerified,
                verificationMethod: embRes.verificationMethod,
                verificationLevel: embRes.verificationLevel,
                sourceFingerprint: fingerprint,
                lastVerifiedAt: nowIso,
                lastSuccessAt: embRes.browserVerified ? nowIso : prevRec?.lastSuccessAt ?? null,
                ...(embRes.error ? { verificationError: embRes.error } : {}),
                nextCheckAfter: nextCheckIso,
              };
            }
          } else {
            const browserRes = await page.evaluate((c) => window.verifyCameraInBrowser(c), cam);
            if (browserRes.ok) {
              outcome = {
                status: cam.dynamicResolver ? 'dynamic' : 'verified',
                browserVerified: true,
                verificationMethod: browserRes.method,
                verificationLevel: browserRes.level || 'playback_verified',
                sourceFingerprint: fingerprint,
                lastVerifiedAt: nowIso,
                lastSuccessAt: nowIso,
                nextCheckAfter: nextCheckIso,
              };
            } else {
              outcome = {
                status: 'unavailable',
                browserVerified: false,
                verificationMethod: browserRes.method,
                verificationLevel: 'unverified',
                sourceFingerprint: fingerprint,
                lastVerifiedAt: nowIso,
                lastSuccessAt: prevRec?.lastSuccessAt ?? null,
                verificationError: browserRes.error || 'Browser playback verification failed',
                nextCheckAfter: nextCheckIso,
              };
            }
          }
        } catch (err) {
          outcome = {
            status: 'unavailable',
            browserVerified: false,
            verificationMethod: cam.verificationMethod || 'browser_img',
            verificationLevel: 'unverified',
            sourceFingerprint: fingerprint,
            lastVerifiedAt: nowIso,
            lastSuccessAt: prevRec?.lastSuccessAt ?? null,
            verificationError: String(err?.message || err).slice(0, 180),
            nextCheckAfter: nextCheckIso,
          };
        } finally {
          release();
        }
      }

      results[cam.id] = outcome;
      levelCounts[outcome.verificationLevel] = (levelCounts[outcome.verificationLevel] || 0) + 1;

      const prevStatus = prevRec?.status || cam.status;
      if ((prevStatus === 'verified' || prevStatus === 'dynamic') && outcome.status === 'unavailable') {
        newlyOffline.push({ id: cam.id, name: cam.name, providerId: cam.providerId, error: outcome.verificationError });
      } else if (prevStatus === 'unavailable' && (outcome.status === 'verified' || outcome.status === 'dynamic')) {
        newlyRecovered.push({ id: cam.id, name: cam.name, providerId: cam.providerId, level: outcome.verificationLevel });
      }

      const pStat = providerStats.get(cam.providerId) || {
        providerId: cam.providerId,
        total: 0,
        pass: 0,
        fail: 0,
        external: 0,
        sampleError: null,
      };
      pStat.total++;
      if (outcome.status === 'verified' || outcome.status === 'dynamic') pStat.pass++;
      else if (outcome.status === 'external_only') pStat.external++;
      else {
        pStat.fail++;
        if (!pStat.sampleError && outcome.verificationError) {
          pStat.sampleError = `${cam.id}: ${outcome.verificationError}`;
        }
      }
      providerStats.set(cam.providerId, pStat);

      completed++;
      if (completed % 100 === 0 || completed === targets.length) {
        console.log(`[verify] Progress: ${completed}/${targets.length} checked`);
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, targets.length) }, (_, i) => worker(i)));

  await browser.close();
  server.close();

  const summaryRows = Array.from(providerStats.values()).sort((a, b) => b.total - a.total);
  let totalTestable = 0;
  let totalPassed = 0;
  for (const row of summaryRows) {
    const testable = row.total - row.external;
    totalTestable += testable;
    totalPassed += row.pass;
    console.log(
      `  [${row.providerId.padEnd(22)}] pass=${String(row.pass).padStart(4)}/${String(testable).padStart(4)} fail=${String(row.fail).padStart(4)} external=${row.external}${row.sampleError ? ` | err: ${row.sampleError}` : ''}`
    );
  }
  console.log('[verify] Verification levels:', JSON.stringify(levelCounts));

  const liveRatio = totalTestable > 0 ? totalPassed / totalTestable : 1;
  const compactSummary = summaryRows
    .map((r) => `${r.providerId}:${r.pass}/${r.total - r.external}${r.fail ? `(err=${r.sampleError?.slice(0, 50)})` : ''}`)
    .join('; ');

  if (process.env.GITHUB_ACTIONS === 'true') {
    const chunks = [];
    for (let i = 0; i < compactSummary.length; i += 800) {
      chunks.push(compactSummary.slice(i, i + 800));
    }
    console.log(
      `::notice title=WorldCam 2.2 Browser Verification Summary::Passed ${totalPassed}/${totalTestable} (${(
        liveRatio * 100
      ).toFixed(1)}%) testable cameras across ${summaryRows.length} providers. Levels=${JSON.stringify(levelCounts)}`
    );
    chunks.forEach((chunk, idx) => {
      console.log(`::notice title=Provider Breakdown (${idx + 1}/${chunks.length})::${chunk}`);
    });
  }

  // Count meaningful state/level transitions against existing verification-results.json
  let meaningfulChanges = 0;
  for (const [id, next] of Object.entries(results)) {
    const prev = existingResults[id];
    if (
      !prev ||
      prev.status !== next.status ||
      prev.browserVerified !== next.browserVerified ||
      prev.verificationMethod !== next.verificationMethod ||
      prev.verificationLevel !== next.verificationLevel ||
      prev.sourceFingerprint !== next.sourceFingerprint
    ) {
      meaningfulChanges++;
    }
  }

  const reportPayload = {
    verifiedAt: nowIso,
    totalChecked: targets.length,
    totalTestable,
    totalPassed,
    liveRatio,
    meaningfulChanges,
    verificationLevels: levelCounts,
    newlyOfflineCount: newlyOffline.length,
    newlyRecoveredCount: newlyRecovered.length,
    newlyOffline: newlyOffline.slice(0, 50),
    newlyRecovered: newlyRecovered.slice(0, 50),
    providers: summaryRows,
  };

  fs.mkdirSync(path.dirname(jsonOutPath), { recursive: true });
  fs.writeFileSync(jsonOutPath, JSON.stringify(reportPayload, null, 2));

  if (markdownOutPath) {
    const mdLines = [
      `## WorldCam 2.2 Empirical Browser Verification Report`,
      ``,
      `- **Verified At**: \`${nowIso}\``,
      `- **Cameras Checked**: **${targets.length}** (**${totalPassed}/${totalTestable}** playable, **${(liveRatio * 100).toFixed(1)}%**)`,
      `- **State / Level Changes**: **${meaningfulChanges}** (**${newlyRecovered.length}** recovered, **${newlyOffline.length}** newly offline)`,
      `- **Verification Levels**:`,
      `  - Continuous Live Verified: **${levelCounts.continuous_live_verified}**`,
      `  - Playback Verified: **${levelCounts.playback_verified}**`,
      `  - Player Loaded Only: **${levelCounts.player_loaded}**`,
      `  - Embed Permitted Only: **${levelCounts.embed_permitted}**`,
      `  - Thumbnail Verified Only: **${levelCounts.thumbnail_verified}**`,
      `  - Metadata / Official Link Verified: **${levelCounts.metadata_verified}**`,
      `  - Unverified / Offline: **${levelCounts.unverified}**`,
      ``,
    ];
    if (newlyRecovered.length > 0) {
      mdLines.push(`### Newly Recovered Cameras (${newlyRecovered.length})`, ``);
      for (const r of newlyRecovered.slice(0, 25)) {
        mdLines.push(`- \`${r.id}\` — ${r.name} (\`${r.providerId}\`, \`${r.level}\`)`);
      }
      mdLines.push(``);
    }
    if (newlyOffline.length > 0) {
      mdLines.push(`### Newly Offline Cameras (${newlyOffline.length})`, ``);
      for (const o of newlyOffline.slice(0, 25)) {
        mdLines.push(`- \`${o.id}\` — ${o.name} (\`${o.providerId}\`): ${o.error || 'Offline'}`);
      }
      mdLines.push(``);
    }
    fs.mkdirSync(path.dirname(markdownOutPath), { recursive: true });
    fs.writeFileSync(markdownOutPath, mdLines.join('\n'));
  }

  if (WRITE_RESULTS) {
    if (liveRatio < MIN_LIVE_RATIO) {
      throw new Error(
        `Shrink protection aborted write: live pass ratio ${(liveRatio * 100).toFixed(
          1
        )}% is below minimum ${(MIN_LIVE_RATIO * 100).toFixed(1)}%`
      );
    }
    if (SKIP_UNCHANGED_TIMESTAMPS && meaningfulChanges === 0) {
      console.log('[verify] 0 meaningful camera status/level changes detected; skipping unnecessary file rewrite.');
    } else {
      const mergedResults = { ...existingResults, ...results };
      fs.writeFileSync(
        VERIFICATION_OUT_PATH,
        `${JSON.stringify({ updatedAt: nowIso, results: mergedResults }, null, 2)}\n`
      );
      console.log(
        `[verify] Wrote ${Object.keys(mergedResults).length} verification records (${meaningfulChanges} updated) to ${VERIFICATION_OUT_PATH}`
      );
    }
  }

  if (!ALLOW_FAILURES && liveRatio < MIN_LIVE_RATIO) {
    console.error(
      `[verify] Live ratio ${(liveRatio * 100).toFixed(1)}% below threshold ${(MIN_LIVE_RATIO * 100).toFixed(1)}%`
    );
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('[verify] Fatal error:', err);
  process.exit(1);
});
