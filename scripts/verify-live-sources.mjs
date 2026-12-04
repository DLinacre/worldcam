#!/usr/bin/env node
/**
 * WorldCam 2.0 Real-Browser Live Source Verifier
 *
 * Uses headless Playwright Chromium + local HTTP harness with hls.js to verify that feeds
 * genuinely decode and render in a cross-origin browser context:
 * - image:   HTMLImageElement onload + naturalWidth >= 32
 * - mjpeg:   HTMLImageElement streaming frame decode (naturalWidth >= 32)
 * - mp4:     HTMLVideoElement loadedmetadata + videoWidth > 0
 * - hls:     hls.js FRAG_LOADED without fatal CORS or network error
 * - embed:   YouTube oEmbed 200 OK + browser thumbnail decode (naturalWidth >= 320)
 * - dynamic: Live CORS fetch to api.data.gov.sg + browser <img> decode of resolved frame
 * - external_only: Marked verificationMethod='not_applicable', browserVerified=false
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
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
const countryArg = args.find((a) => a.startsWith('--country='));
const FILTER_COUNTRY = countryArg ? countryArg.split('=')[1].toUpperCase() : null;
const sampleArg = args.find((a) => a.startsWith('--sample='));
const SAMPLE_PER_PROVIDER = sampleArg ? Number.parseInt(sampleArg.split('=')[1], 10) : 0;
const concurrencyArg = args.find((a) => a.startsWith('--concurrency='));
const CONCURRENCY = concurrencyArg ? Number.parseInt(concurrencyArg.split('=')[1], 10) : 48;
const minLiveArg = args.find((a) => a.startsWith('--min-live-ratio='));
const MIN_LIVE_RATIO = minLiveArg ? Number.parseFloat(minLiveArg.split('=')[1]) : 0.65;

let jsonOutPath = path.join(ROOT_DIR, '.cache', 'verification-report.json');
const jsonOutIdx = args.indexOf('--json-out');
if (jsonOutIdx >= 0 && args[jsonOutIdx + 1]) {
  jsonOutPath = path.resolve(process.cwd(), args[jsonOutIdx + 1]);
}

function startHarnessServer() {
  const hlsJs = fs.readFileSync(HLS_BUNDLE_PATH, 'utf8');
  const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><title>WorldCam Browser Verifier Harness</title></head>
<body>
<script src="/hls.min.js"></script>
<script>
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
      video.preload = 'metadata';
      let done = false;
      const finish = (ok, err) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try { video.pause(); video.removeAttribute('src'); video.load(); } catch {}
        resolve({ ok, error: err || null });
      };
      const timer = setTimeout(() => finish(false, 'Browser <video> metadata timeout'), ms);
      video.onloadedmetadata = () => {
        if (video.videoWidth > 0) finish(true, null);
        else finish(false, 'Video metadata loaded with 0 width');
      };
      video.onloadeddata = () => finish(true, null);
      video.onerror = () => finish(false, 'Browser <video> media/network error');
      video.src = srcUrl;
    });
  }

  function testHls(srcUrl, ms) {
    return new Promise((resolve) => {
      if (!window.Hls || !window.Hls.isSupported()) {
        resolve({ ok: false, error: 'hls.js not supported in browser' });
        return;
      }
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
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
        resolve({ ok, error: err || null });
      };
      const timer = setTimeout(() => finish(false, 'Browser hls.js timeout'), ms);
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
        if (!res.ok) return { ok: false, method: 'dynamic_api', error: 'LTA API HTTP ' + res.status };
        const json = await res.json();
        window.__ltaCache = { ts: Date.now(), cameras: (json.items && json.items[0] && json.items[0].cameras) || [] };
      }
      const match = window.__ltaCache.cameras.find((c) => String(c.camera_id) === camId);
      if (!match || !match.image) return { ok: false, method: 'dynamic_api', error: 'Camera ' + camId + ' missing in LTA response' };
      const imgCheck = await testImg(match.image, 9000, 32);
      return { ok: imgCheck.ok, method: 'dynamic_api', error: imgCheck.error };
    } catch (e) {
      return { ok: false, method: 'dynamic_api', error: String(e && e.message || e) };
    }
  }

  if (pt === 'image') {
    const primary = await testImg(url, timeoutMs, 32);
    if (primary.ok) return { ok: true, method: 'browser_img', error: null };
    if (cam.fallbackUrl) {
      const fb = await testImg(cam.fallbackUrl, 7000, 32);
      if (fb.ok) return { ok: true, method: 'browser_img', error: null, usedFallback: true };
    }
    return { ok: false, method: 'browser_img', error: primary.error };
  }

  if (pt === 'mjpeg') {
    const res = await testImg(url, 9000, 32);
    return { ok: res.ok, method: 'browser_mjpeg', error: res.error };
  }

  if (pt === 'mp4') {
    const primary = await testMp4(url, timeoutMs);
    if (primary.ok) return { ok: true, method: 'browser_video', error: null };
    if (cam.fallbackUrl) {
      const fb = await testImg(cam.fallbackUrl, 7000, 32);
      if (fb.ok) return { ok: true, method: 'browser_img', error: null, usedFallback: true };
    }
    return { ok: false, method: 'browser_video', error: primary.error };
  }

  if (pt === 'hls') {
    const primary = await testHls(url, timeoutMs);
    if (primary.ok) return { ok: true, method: 'browser_hls', error: null };
    if (cam.fallbackUrl) {
      const fb = await testImg(cam.fallbackUrl, 7000, 32);
      if (fb.ok) return { ok: true, method: 'browser_img', error: null, usedFallback: true };
    }
    return { ok: false, method: 'browser_hls', error: primary.error };
  }

  if (pt === 'embed') {
    const isYt = String(url || '').includes('youtube');
    if (isYt) {
      const thumb = cam.previewUrl ? await testImg(cam.previewUrl, 9000, 320) : { ok: true, error: null };
      return { ok: thumb.ok, method: 'youtube_oembed', error: thumb.error };
    }
    return new Promise((resolve) => {
      const iframe = document.createElement('iframe');
      iframe.style.width = '320px';
      iframe.style.height = '180px';
      iframe.style.position = 'fixed';
      iframe.style.left = '-9999px';
      let done = false;
      const finish = (ok, err) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try { iframe.remove(); } catch {}
        resolve({ ok, method: 'browser_embed', error: err || null });
      };
      const timer = setTimeout(() => finish(false, 'Browser <iframe> load timeout'), 10000);
      iframe.onload = () => finish(true, null);
      iframe.onerror = () => finish(false, 'Browser <iframe> load error');
      iframe.src = url;
      document.body.appendChild(iframe);
    });
  }

  return { ok: false, method: 'not_applicable', error: 'Unsupported playbackType ' + pt };
};
</script>
</body>
</html>`;

  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      if (req.url === '/hls.min.js') {
        res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
        res.end(hlsJs);
      } else {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/harness.html` });
    });
  });
}

async function checkYoutubeOembed(sourceUrl) {
  try {
    const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(sourceUrl)}&format=json`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 WorldCamVerifier/2.0' },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) {
      return { ok: false, error: `YouTube oEmbed HTTP ${res.status}` };
    }
    return { ok: true, error: null };
  } catch (err) {
    return { ok: false, error: `YouTube oEmbed error: ${err?.message || err}` };
  }
}

async function checkEmbedHeaders(playbackUrl) {
  try {
    const res = await fetch(playbackUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 WorldCamVerifier/2.1' },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) {
      return { ok: false, error: `Embed HTTP ${res.status}` };
    }
    const xfo = (res.headers.get('x-frame-options') || '').toUpperCase();
    if (xfo.includes('DENY') || xfo.includes('SAMEORIGIN')) {
      return { ok: false, error: `Embed blocked by X-Frame-Options: ${xfo}` };
    }
    const csp = res.headers.get('content-security-policy') || '';
    if (/frame-ancestors\s+'none'/i.test(csp) || /frame-ancestors\s+'self'\s*(?:;|$)/i.test(csp)) {
      return { ok: false, error: 'Embed blocked by CSP frame-ancestors' };
    }
    return { ok: true, error: null };
  } catch (err) {
    return { ok: false, error: `Embed fetch error: ${err?.message || err}` };
  }
}

async function main() {
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const nowIso = new Date().toISOString();
  const nextCheckIso = new Date(Date.now() + 24 * 3600 * 1000).toISOString();

  let targets = catalog.cameras;
  if (FILTER_COUNTRY) {
    targets = targets.filter((c) => c.countryCode === FILTER_COUNTRY);
  }
  if (UNVERIFIED_ONLY) {
    targets = targets.filter(
      (c) => !c.browserVerified && c.status !== 'external_only' && c.status !== 'unavailable'
    );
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

  // Interleave cameras round-robin across hostnames so global workers never convoy behind one host's 10-slot cap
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

  const { server, url: harnessUrl } = await startHarnessServer();
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required', '--disable-dev-shm-usage'],
  });

  const pageCount = Math.min(8, Math.max(1, Math.ceil(CONCURRENCY / 6)));
  const context = await browser.newContext({
    userAgent:
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
    ignoreHTTPSErrors: false,
  });
  const pages = [];
  for (let i = 0; i < pageCount; i++) {
    const p = await context.newPage();
    await p.goto(harnessUrl, { waitUntil: 'load' });
    pages.push(p);
  }

  const activePerHost = new Map();
  async function acquireHostSlot(targetUrl) {
    if (!targetUrl) return () => {};
    let host = 'default';
    try {
      host = new URL(targetUrl).hostname;
    } catch {}
    while ((activePerHost.get(host) || 0) >= 10) {
      await new Promise((r) => setTimeout(r, 40));
    }
    activePerHost.set(host, (activePerHost.get(host) || 0) + 1);
    return () => {
      activePerHost.set(host, Math.max(0, (activePerHost.get(host) || 1) - 1));
    };
  }

  const results = {};
  const providerStats = new Map();
  let cursor = 0;
  let completed = 0;

  async function worker(workerIdx) {
    const page = pages[workerIdx % pages.length];
    while (true) {
      const idx = cursor++;
      if (idx >= targets.length) break;
      const cam = targets[idx];

      let outcome;
      if (cam.status === 'external_only') {
        outcome = {
          status: 'external_only',
          browserVerified: false,
          verificationMethod: 'not_applicable',
          lastVerifiedAt: nowIso,
          lastSuccessAt: null,
          nextCheckAfter: nextCheckIso,
        };
      } else if (cam.playbackType === 'external' && cam.status === 'unavailable') {
        outcome = {
          status: 'unavailable',
          browserVerified: false,
          verificationMethod: 'not_applicable',
          lastVerifiedAt: nowIso,
          lastSuccessAt: cam.lastSuccessAt ?? null,
          verificationError: cam.verificationError || cam.note || 'Upstream reports camera offline',
          nextCheckAfter: nextCheckIso,
        };
      } else {
        const release = await acquireHostSlot(cam.playbackUrl || cam.sourceUrl);
        try {
          let embedPrecheckOk = true;
          let embedPrecheckErr = null;
          let embedMethod = 'youtube_oembed';
          if (cam.playbackType === 'embed') {
            if (String(cam.playbackUrl || '').includes('youtube')) {
              const oe = await checkYoutubeOembed(cam.sourceUrl);
              embedPrecheckOk = oe.ok;
              embedPrecheckErr = oe.error;
              embedMethod = 'youtube_oembed';
            } else {
              const eh = await checkEmbedHeaders(cam.playbackUrl);
              embedPrecheckOk = eh.ok;
              embedPrecheckErr = eh.error;
              embedMethod = 'browser_embed';
            }
          }

          if (!embedPrecheckOk) {
            outcome = {
              status: 'unavailable',
              browserVerified: false,
              verificationMethod: embedMethod,
              lastVerifiedAt: nowIso,
              lastSuccessAt: null,
              verificationError: embedPrecheckErr,
              nextCheckAfter: nextCheckIso,
            };
          } else {
            const browserRes = await page.evaluate((c) => window.verifyCameraInBrowser(c), cam);
            if (browserRes.ok) {
              outcome = {
                status: cam.dynamicResolver ? 'dynamic' : 'verified',
                browserVerified: true,
                verificationMethod: browserRes.method,
                lastVerifiedAt: nowIso,
                lastSuccessAt: nowIso,
                nextCheckAfter: nextCheckIso,
              };
            } else {
              outcome = {
                status: 'unavailable',
                browserVerified: false,
                verificationMethod: browserRes.method,
                lastVerifiedAt: nowIso,
                lastSuccessAt: null,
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
            lastVerifiedAt: nowIso,
            lastSuccessAt: null,
            verificationError: String(err?.message || err).slice(0, 180),
            nextCheckAfter: nextCheckIso,
          };
        } finally {
          release();
        }
      }

      results[cam.id] = outcome;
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
      if (completed % 250 === 0 || completed === targets.length) {
        console.log(`[verify] Progress: ${completed}/${targets.length} checked`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, (_, i) => worker(i)));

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
      `  [${row.providerId.padEnd(20)}] pass=${String(row.pass).padStart(4)}/${String(testable).padStart(4)} fail=${String(row.fail).padStart(4)} external=${row.external}${row.sampleError ? ` | err: ${row.sampleError}` : ''}`
    );
  }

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
      `::notice title=WorldCam Browser Verification Summary::Passed ${totalPassed}/${totalTestable} (${(
        liveRatio * 100
      ).toFixed(1)}%) testable cameras across ${summaryRows.length} providers.`
    );
    chunks.forEach((chunk, idx) => {
      console.log(`::notice title=Provider Breakdown (${idx + 1}/${chunks.length})::${chunk}`);
    });
  }

  fs.mkdirSync(path.dirname(jsonOutPath), { recursive: true });
  fs.writeFileSync(
    jsonOutPath,
    JSON.stringify(
      {
        verifiedAt: nowIso,
        totalChecked: targets.length,
        totalTestable,
        totalPassed,
        liveRatio,
        providers: summaryRows,
      },
      null,
      2
    )
  );

  if (WRITE_RESULTS) {
    if (liveRatio < MIN_LIVE_RATIO) {
      throw new Error(
        `Shrink protection aborted write: live pass ratio ${(liveRatio * 100).toFixed(
          1
        )}% is below minimum ${(MIN_LIVE_RATIO * 100).toFixed(1)}%`
      );
    }
    let existing = {};
    if (fs.existsSync(VERIFICATION_OUT_PATH)) {
      try {
        existing = JSON.parse(fs.readFileSync(VERIFICATION_OUT_PATH, 'utf8')).results || {};
      } catch {}
    }
    const mergedResults = { ...existing, ...results };
    fs.writeFileSync(
      VERIFICATION_OUT_PATH,
      `${JSON.stringify({ updatedAt: nowIso, results: mergedResults }, null, 2)}\n`
    );
    console.log(`[verify] Wrote ${Object.keys(mergedResults).length} verification records to ${VERIFICATION_OUT_PATH}`);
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
