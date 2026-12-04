# WorldCam 🌍 (v2.1 — Barnsley, Yorkshire & UK Regional Expansion)

**WorldCam** is an open-source, installable 3D global & UK regional webcam explorer built with **Next.js 16**, **React 19**, **TypeScript**, **Tailwind CSS**, **MapLibre GL JS**, and **HLS.js**.

WorldCam connects **directly from your browser** to audited public-domain, scientific, municipal, and open-government camera feeds across all **7 continents** and all **4 UK nations**—requiring **zero API keys**, **zero user accounts**, **zero required environment variables**, and **zero server-side media proxying**.

---

## Coverage & Delivery Transparency

WorldCam separates continuous live video streams from refreshing short MP4 video clips (such as Transport for London JamCams), periodic camera snapshots, dynamic open-API feeds, official external-portal links, and known upstream operator outages. Exact real-time counts are computed deterministically in `public/data/catalog.json` and exposed via `GET /api/health`:

| Metric | Empirical Count | Description |
| --- | ---: | --- |
| **Registered Public Cameras** | **8,143** | Pole-deduplicated geographic camera records (`providerId + rounded coordinates`) |
| **Browser-Verified In-Page Playable Feeds** | **6,871** | Empirically verified in headless Chromium (`verifiedPlayableFeeds: 6,869` + `dynamicLiveFeeds: 2`) |
| **Continuous Live Video Streams** | **621** | Continuous browser-playable video (`HLS .m3u8`, `MJPEG`, and verified `youtube-nocookie.com` / browser `iframe` embeds) |
| **Refreshing Video Clips** | **807** | Short looping `MP4` video clips refreshed every few minutes (e.g., TfL JamCams & Hessen Mobil) |
| **Periodic Snapshots** | **5,443** | Updating high-resolution still cameras (`staticSnapshotCameras: 5,441` + `dynamicSnapshotCameras: 2` via Singapore `data.gov.sg`) |
| **Official External-Link Only** | **39** | Cameras whose operator terms prohibit third-party hotlinking/embedding (`National Highways`, `TrafficWatchNI`, `Traffic Scotland`, `Farson Digital`, `Camsecure`, `NYC DOT`, `INGV`, `SANParks`, `Western Wall`) or serve plain `http://` (`Cirebon`) |
| **Known Upstream Outages** | **1,233** | Cameras detected offline, seasonal/winter-closed, or cross-origin restricted by real Chromium verification (`status: "unavailable"`) |
| **Global Footprint** | **31** | **31 countries & territories** across all **7 continents** (`AQ`, `AF`, `AS`, `EU`, `NA`, `OC`, `SA`) and **54 audited providers** |

---

## United Kingdom, England, Yorkshire & Barnsley Coverage (`v2.1`)

WorldCam `v2.1` expands UK coverage from `800` London-only cameras in `v2.0` to **`947` registered UK cameras (`915` verified playable in-page + `30` honest official external portals + `2` offline)** across **all 4 UK nations**, **all 9 English regions**, and **all 4 Yorkshire sub-regions**:

| UK Scope | Registered | Playable In-Page | Live Video | Refreshing Clips | Snapshots | Official External Links |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **United Kingdom (All 4 Nations)** | **947** | **915** | **57** | **799** | **59** | **30** |
| **England (All 9 Regions)** | **896** | **877** | **43** | **799** | **35** | **17** |
| **Wales** (`Traffic Wales OGL` + live streams) | **29** | **29** | **6** | **0** | **23** | **0** |
| **Scotland** (Live streams + `Traffic Scotland` links) | **9** | **7** | **6** | **0** | **1** | **2** |
| **Northern Ireland** (Belfast Lough, Bangor + `TrafficWatchNI` portals) | **13** | **2** | **2** | **0** | **0** | **11** |
| **Yorkshire & the Humber (All 4 Sub-Regions)** | **53** | **39** | **14** | **0** | **25** | **14** |
| ↳ *South Yorkshire* (Barnsley M1/Penistone portals + Sheffield/Peak District 24/7 live) | *9* | *2* | *2* | *0* | *0* | *7* |
| ↳ *West Yorkshire* (Wakefield Cathedral, Leeds Parkinson Tower, Bradford, Railcam) | *9* | *6* | *6* | *0* | *0* | *3* |
| ↳ *North Yorkshire* (24 North Yorkshire Council OGL road cams + Visit Thirsk HLS + York/NYMR) | *32* | *30* | *5* | *0* | *25* | *2* |
| ↳ *East Riding of Yorkshire* (Bridlington Bay live + M62/Humber portals) | *3* | *1* | *1* | *0* | *0* | *2* |

### Barnsley (`53.5526, -1.4797`) Proximity & Honest Availability
- **Within 10 km of Barnsley**: `3` official National Highways M1 motorway cameras (`J36 Tankersley`, `J37 Dodworth`, `J38 Haigh`). Because National Highways Crown Copyright terms prohibit unauthorized third-party image hotlinking/rebroadcasting and Barnsley Metropolitan Borough Council operates no public open-data traffic CCTV API, WorldCam surfaces these `3` official viewer links transparently as **`OFFICIAL EXTERNAL LINK`** and automatically suggests the nearest verified playable streams (**Wakefield Cathedral Live Cam** at `14.5 km`, **Sheffield / Peak District Barn Owl & Multiview Live** at `24.5–24.8 km`, and **University of Leeds Parkinson Tower Live** at `28.5 km`).
- **Within 25 km of Barnsley**: **`13` registered cameras (`4` verified live video streams + `9` official external links)**.
- **Within 50 km of Barnsley**: **`23` registered cameras (`12` verified playable: `9` live video + `3` open-data snapshots)**.
- **Within 100 km of Barnsley**: **`49` registered cameras (`35` verified playable: `15` live video + `20` open-data snapshots)**.
- **Within 200 km of Barnsley**: **`77` registered cameras (`60` verified playable: `26` live video + `34` open-data snapshots)**.

See [`docs/CAMERA_SOURCES.md`](docs/CAMERA_SOURCES.md) for the complete source-by-source UK & global licensing audit and documented exclusions.

---

## Reproducible Data Pipeline & Browser Verification

1. **Cryptographically Locked Upstream Sources (`data/upstream/sources-lock.json`)**
   - Upstream open-source catalogs are pinned by immutable 40-character Git commit SHA and verified against SHA-256 tarball digests (`npm run catalog:build`).
   - Committed open-data snapshots (`data/upstream/*.json`), the UK regional dataset (`data/upstream/uk-expansion.json`), and the authoritative 54-provider registry (`data/upstream/providers-registry.json`) allow clean-clone deterministic builds without API keys.
2. **Real-Browser Chromium Verification (`scripts/verify-live-sources.mjs`)**
   - Unlike naive HTTP `HEAD` checks that miss `Cross-Origin-Resource-Policy`, CORS blocks, `X-Frame-Options` / CSP `frame-ancestors` restrictions, or broken `.m3u8` media playlists, `npm run catalog:verify` launches headless **Playwright Chromium** with a local `hls.js` harness.
   - Verifies `<img naturalWidth>`, `<video loadeddata>`, `Hls.Events.LEVEL_LOADED / FRAG_LOADED`, YouTube `oEmbed` status, `X-Frame-Options` / `Content-Security-Policy` headers on generic browser embeds, and live `api.data.gov.sg` dynamic resolution.

---

## Key Features

- **Barnsley / UK Quick-Preset Bar & Radius Explorer**:
  - Instant one-tap regional presets (**Barnsley**, **South Yorkshire**, **Yorkshire**, **England**, **United Kingdom**, **World**).
  - Geospatial radius filtering (**10 km**, **25 km**, **50 km**, **100 km**, **200 km**) with Haversine distance badges (`km` from active reference point), nearest-first sorting, UK gazetteer town/postcode-area search, and opt-in browser geolocation (`Near Me`—never auto-prompted on page load).
- **Truthful 5-State Delivery Badges Everywhere**:
  - Distinct visual badges across the 3D Map legend, Camera Cards, Viewer Modal, Multi-Camera Live Wall, and Coverage Audit Modal: **`LIVE VIDEO`**, **`REFRESHING VIDEO CLIP`**, **`PERIODIC SNAPSHOT`**, **`OFFICIAL EXTERNAL LINK`**, and **`OFFLINE`**.
- **Interactive 3D Globe, Directory & Multi-Camera Live Wall**:
  - MapLibre GL JS v5 3D globe projection with atmospheric glow, GPU clustering, status-coded pins, hover previews, paginated Directory, and 4-tile lazy-mounted (`IntersectionObserver`) Live Wall.
- **Installable PWA**:
  - Versioned Service Worker (`worldcam-shell-v2.1.0`) caches static shell assets and triggers an non-intrusive update banner when a newer deployment activates—never caching or spoofing live camera media offline.
- **Keyless Public REST API**:
  - `GET /api/health` — Live catalog summary + UK nation, English region, Yorkshire sub-region, and Barnsley proximity breakdown
  - `GET /api/providers` — Audited 54-provider registry with `registeredCameraCount`, `playableCameraCount`, and weak `ETag` (`304`) support
  - `GET /api/cameras?ukRegion=Yorkshire%20and%20the%20Humber&delivery=live_video&lat=53.5526&lon=-1.4797&radiusKm=50&sort=nearest` — Strict HTTP `400` parameter validation, UK nation/region/sub-region filters, `refreshing_clip` delivery filter, nearest-first geospatial sorting, pagination, and `ETag` / `304` support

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
