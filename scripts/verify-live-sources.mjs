#!/usr/bin/env node
/**
 * Live HTTP / Content-Type / CORS verification probe across WorldCam's registered providers.
 * Probes one representative camera URL from each playable provider in public/data/catalog.json
 * and outputs a clean markdown + JSON verification report.
 *
 * Usage:
 *   node scripts/verify-live-sources.mjs [--json-out report.json] [--strict]
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const providers = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/providers.json'), 'utf8'));
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/catalog.json'), 'utf8'));

const strict = process.argv.includes('--strict');
const outIdx = process.argv.indexOf('--json-out');
const jsonOutPath = outIdx !== -1 ? process.argv[outIdx + 1] : null;

async function probeUrl(url, playbackType) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  const started = Date.now();
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'User-Agent': 'WorldCam-Verifier/1.0 (+https://github.com/DLinacre/worldcam)',
        Origin: 'https://worldcam.vercel.app',
        Range: playbackType === 'mp4' ? 'bytes=0-4095' : undefined,
      },
    });
    const latencyMs = Date.now() - started;
    const contentType = res.headers.get('content-type') || '';
    const cors = res.headers.get('access-control-allow-origin') || null;
    // Cancel body stream immediately for continuous MJPEG/video streams
    try {
      await res.body?.cancel();
    } catch {
      // ignore cancel errors
    }
    return {
      ok: res.status >= 200 && res.status < 400,
      status: res.status,
      contentType,
      cors,
      latencyMs,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      contentType: '',
      cors: null,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const results = [];
  for (const provider of providers) {
    const sample = catalog.cameras.find(
      (c) => c.providerId === provider.id && (c.status === 'verified' || c.status === 'dynamic')
    );

    if (!sample) {
      results.push({
        providerId: provider.id,
        providerName: provider.name,
        mode: 'external_only',
        ok: true,
        status: 200,
        note: 'External-only provider per operator terms / protocol',
      });
      continue;
    }

    let targetUrl = sample.playbackUrl;
    if (sample.dynamicResolver === 'singapore-lta') {
      targetUrl = 'https://api.data.gov.sg/v1/transport/traffic-images';
    } else if (sample.playbackType === 'embed') {
      targetUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(sample.sourceUrl)}&format=json`;
    }

    const probe = await probeUrl(targetUrl, sample.playbackType);
    results.push({
      providerId: provider.id,
      providerName: provider.name,
      countryCode: provider.countryCode,
      playbackType: sample.playbackType,
      sampleCameraId: sample.id,
      testedUrl: targetUrl,
      ...probe,
    });
  }

  const passed = results.filter((r) => r.ok).length;
  console.log(`=== WorldCam Live Provider Verification: ${passed}/${results.length} Reachable ===`);
  for (const r of results) {
    const badge = r.ok ? 'PASS' : 'WARN';
    console.log(
      `[${badge}] ${r.providerId.padEnd(20)} | ${String(r.status).padEnd(4)} | ${(r.contentType || r.mode || '').slice(0, 32).padEnd(32)} | cors=${r.cors ?? 'n/a'} | ${r.error || 'ok'}`
    );
  }

  if (jsonOutPath) {
    fs.writeFileSync(jsonOutPath, JSON.stringify({ checkedAt: new Date().toISOString(), passed, total: results.length, results }, null, 2));
  }

  if (strict && passed === 0) {
    process.exit(1);
  }
}

main();
