# WorldCam 🌍 (v2.0)

**WorldCam** is an open-source, installable 3D global webcam explorer built with **Next.js 16**, **React 19**, **TypeScript**, **Tailwind CSS**, **MapLibre GL JS**, and **HLS.js**.

WorldCam connects **directly from your browser** to audited public-domain, scientific, municipal, and open-government camera feeds across all **7 continents**—requiring **zero API keys**, **zero user accounts**, **zero required environment variables**, and **zero server-side media proxying**.

---

## Coverage & Delivery Transparency

WorldCam separates continuous live video streams from periodic camera snapshots, dynamic open-API feeds, external-only sources, and known upstream operator outages. Exact real-time counts are computed deterministically in `public/data/catalog.json` and exposed via `GET /api/health`:

| Metric | Empirical Count | Description |
| --- | ---: | --- |
| **Registered Public Cameras** | **7,996** | Pole-deduplicated geographic camera records (`providerId + rounded coordinates`) |
| **Browser-Verified In-Page Playable Feeds** | **6,755** | Empirically verified in headless Chromium (`verifiedPlayableFeeds: 6,753` + `dynamicLiveFeeds: 2`) |
| **Live Video Streams** | **1,371** | Continuous browser-playable video (`HLS .m3u8`, `MP4` loops, `MJPEG`, and verified `youtube-nocookie.com` live streams) |
| **Periodic Snapshots** | **5,384** | Updating high-resolution still cameras (`staticSnapshotCameras: 5,382` + `dynamicSnapshotCameras: 2` via Singapore `data.gov.sg`) |
| **Official External-Link Only** | **9** | Cameras whose operator terms prohibit third-party hotlinking/auto-refresh (`NYC DOT`, `Western Wall Heritage Foundation`, `INGV`, `SANParks`) or serve plain `http://` (`Cirebon`) |
| **Known Upstream Outages** | **1,232** | Cameras detected offline, seasonal/winter-closed, or cross-origin restricted (`Cross-Origin-Resource-Policy: same-origin`) by real Chromium verification (`status: "unavailable"`) |
| **Global Footprint** | **31** | **31 countries & territories** across all **7 continents** (`AQ`, `AF`, `AS`, `EU`, `NA`, `OC`, `SA`) and **44 audited providers** |

---

## Reproducible Data Pipeline & Browser Verification

1. **Cryptographically Locked Upstream Sources (`data/upstream/sources-lock.json`)**
   - Upstream open-source catalogs are pinned by immutable 40-character Git commit SHA and verified against SHA-256 tarball digests (`npm run catalog:build`).
   - Committed open-data snapshots (`data/upstream/*.json`) and the authoritative 44-provider registry (`data/upstream/providers-registry.json`) allow clean-clone deterministic builds without API keys.
2. **Real-Browser Chromium Verification (`scripts/verify-live-sources.mjs`)**
   - Unlike naive HTTP `HEAD` checks that miss `Cross-Origin-Resource-Policy`, CORS blocks, broken `.m3u8` media playlists, or placeholder error images, `npm run catalog:verify` launches headless **Playwright Chromium** with a local `hls.js` harness.
   - Verifies `<img naturalWidth>`, `<video loadeddata>`, `Hls.Events.LEVEL_LOADED / FRAG_LOADED`, YouTube `oEmbed` status, and live `api.data.gov.sg` dynamic resolution, recording `browserVerified`, `lastVerifiedAt`, and `verificationMethod` per camera.

---

## Key Features

- **Interactive 3D Globe**: MapLibre GL JS v5 3D globe projection with atmospheric glow, GPU clustering, status-coded pins, orbital auto-spin, hover previews, and instant 7-continent / 31-country / landmark fly-to.
- **Delivery Mode & Continent Filters**: Filter between **All Feeds**, **Live Video Only**, and **Periodic Snapshots**, narrow by continent/country/category/format, or search across cameras and landmarks.
- **Directory List & Multi-Camera Live Wall**: Switch seamlessly between the 3D Globe, a paginated Global Camera Directory, and a 4-tile lazy-mounted (`IntersectionObserver`) Multi-Camera Live Wall.
- **Resilient Camera Viewer**:
  - Automatic single `hls.js` network/media error recovery before falling back to snapshot image URLs where available.
  - Exponential backoff on snapshot errors (`2×` up to `120s`) with stale-feed warnings after consecutive failures.
  - Fullscreen toggle (`F`), keyboard navigation (`←`, `→`, `Esc`), shareable deep links (`?cam=...`), and prominent operator attribution & licence links.
- **Installable PWA**: Versioned Service Worker (`worldcam-shell-v2.0.0`) caches static shell assets and triggers an non-intrusive update banner when a newer deployment activates—never caching or spoofing live camera media offline.
- **Keyless Public REST API**:
  - `GET /api/health` — Live catalog summary breakdown (`Cache-Control` enabled)
  - `GET /api/providers` — Audited 44-provider registry with `registeredCameraCount`, `playableCameraCount`, and weak `ETag` (`304`) support
  - `GET /api/cameras?q=yellowstone&delivery=live_video&continent=North%20America&limit=50&offset=0` — Strict HTTP `400` parameter validation, pagination (`offset`, `limit`, `hasMore`), geospatial Haversine lookup (`lat`, `lon`, `radiusKm`), and `ETag` / `304` support

---

## Local Development

WorldCam requires **Node.js 22+** (`26.x` recommended in CI & Vercel) and **zero environment variables**.

```bash
# 1. Install dependencies
npm ci

# 2. Rebuild & validate the camera catalog from locked upstream archives + open-data snapshots
npm run catalog:build
node scripts/build-catalog.mjs --validate-only

# 3. Start local development server (http://localhost:3000)
npm run dev
```

### Quality, Verification & Build Scripts

```bash
npm run typecheck       # TypeScript strict check
npm run lint            # ESLint flat-config check (src, tests, scripts)
npm test                # Vitest unit, API route, component & catalog integrity suite
npm run build           # Production Next.js Turbopack build
npm run catalog:verify  # Headless Playwright Chromium + hls.js live source verifier
npm run test:e2e        # Playwright Desktop Chromium & Mobile Android E2E suite
```

---

## Deploying to Vercel

WorldCam runs out-of-the-box on **Vercel Hobby**:
- **Framework Preset**: Next.js
- **Node.js Version**: `26.x`
- **Production Branch**: `main`
- **Environment Variables Required**: None

---

## Licence

Application source code is released under the [MIT License](LICENSE). Camera streams, snapshots, and geolocation datasets remain subject to the licences and terms of their respective operators—see [`docs/CAMERA_SOURCES.md`](docs/CAMERA_SOURCES.md).
