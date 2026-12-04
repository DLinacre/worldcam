# WorldCam 🌍

**WorldCam** is a 100% free, open-source, installable 3D global webcam explorer built with **Next.js**, **TypeScript**, **Tailwind CSS**, **MapLibre GL JS**, and **HLS.js**.

Unlike commercial webcam portals that gate feeds behind 45-second timers, subscriptions, API keys, or unauthorized media proxies, WorldCam connects **directly in your browser** to verified public-domain, scientific, and open-government camera feeds across all **7 continents**—with zero paywalls, zero mandatory API keys, zero user accounts, and zero required environment variables.

---

## Honest Coverage Snapshot

WorldCam reports actual, audited camera counts rather than inflated aggregator claims:

| Metric | Count | Notes |
| --- | ---: | --- |
| **Registered Public Cameras** | **7,801** | Pole-deduplicated real geographic coordinates (`public/data/catalog.json`) |
| **Verified In-Page Playable Feeds** | **7,789** | `7,781` direct HTTPS feeds + `8` live open-API resolved Singapore LTA feeds |
| **Official External-Link Only** | **11** | Operators restricting hotlinking/auto-refresh (`INGV`, `SANParks`) or plain `http://` (`Cirebon`) |
| **Known Operator Outages** | **1** | ESO Extremely Large Telescope (`Cerro Armazones`), honestly marked non-operational per ESO notice |
| **Supported Countries & Territories** | **22** | `US`, `HK`, `GB`, `FI`, `CA`, `JP`, `AU`, `ID`, `NZ`, `IS`, `TH`, `NO`, `TW`, `DE`, `SG`, `CL`, `ZA`, `IT`, `PR`, `AQ`, `GU`, `MP` |
| **Verified Open Providers** | **30** | Full licence, operator, and attribution metadata in [`docs/CAMERA_SOURCES.md`](docs/CAMERA_SOURCES.md) |

### Supported Playback Formats
1. **Live HLS Video (`1,989` streams)** — Powered by `hls.js` + native Safari HLS (`Caltrans`, `Statens vegvesen` Norway, `VDOT`, `MnDOT`, `Iowa DOT`, `Thailand DOH`, `Dishub` Indonesia, etc.)
2. **Live MP4 Loops (`808` streams)** — `Transport for London JamCams` (with snapshot toggle) & `Hessen Mobil` Germany
3. **Live MJPEG Streams (`58` streams)** — `Keelung City CCTV` Taiwan (`multipart/x-mixed-replace`)
4. **Updating High-Res Snapshots (`4,919` feeds)** — `US National Park Service`, `USGS Volcanoes & HIVIS`, `NOAA South Pole & Arctic`, `ESO Paranal VLT Chile`, `Digitraffic Finland`, `Vegagerðin Iceland`, `DWD Germany`, `DriveBC Canada`, `Singapore LTA` (live dynamic API), `HK Transport Dept`, `Live Traffic NSW`, `QLDTraffic`, `NZTA New Zealand`
5. **Official Privacy-Enhanced Embeds (`23` streams)** — `Kyoto City Official Tourism` (`youtube-nocookie.com`)
6. **Honest External Source Links (`12` cameras)** — Direct links to official operator pages where hotlinking is disallowed or plain HTTP is used

---

## Key Features

- **Interactive 3D Globe**: MapLibre GL JS v5 3D globe projection with atmospheric glow, GPU clustering, status-coded pins, orbital auto-spin, hover previews, and instant country/city/landmark fly-to.
- **Directory List & Multi-Camera Live Wall**: Switch seamlessly between the 3D Globe, a sortable Global Camera Directory, and a 4-feed Multi-Camera Live Wall.
- **Full-Featured Camera Viewer**: Fullscreen support, snapshot countdown & manual refresh, video/snapshot fallback toggle, keyboard navigation (`←`, `→`, `F`, `Esc`), shareable deep links (`?cam=...`), and complete operator attribution & licence links.
- **Local-First Personalisation**: Save Favourites, browse Recently Viewed history, and toggle Dark / Light themes in `localStorage`—no account required.
- **Installable PWA**: Web App Manifest, custom crisp icons, and an honest Service Worker that caches the app shell and camera directory metadata for offline browsing **without ever spoofing live streams when offline**.
- **Zero-Key Public JSON Endpoints**:
  - `GET /api/health` — Catalog telemetry & status
  - `GET /api/providers` — Audited provider registry with licences & camera counts
  - `GET /api/cameras?q=yellowstone&country=US&onlyPlayable=true` — Search, filter, or geospatial nearest lookup (`?lat=51.5074&lon=-0.1278`)

---

## Local Development

WorldCam requires **Node.js 20.9+** and **zero environment variables**.

```bash
# 1. Install dependencies
npm install

# 2. Start local development server (http://localhost:3000)
npm run dev
```

### Quality, Verification & Build Scripts

```bash
npm run typecheck       # TypeScript strict check
npm run lint            # ESLint flat-config check
npm test                # Vitest unit, component & 7,801-camera catalog integrity suite
npm run build           # Production Next.js build
npm run catalog:verify  # Live HTTP / Content-Type / CORS probe across all 30 providers
npm run test:e2e        # Playwright Desktop & Mobile Android E2E smoke tests
```

---

## Adding a New Camera Provider

1. Verify that the camera source is publicly accessible without mandatory API keys, registration, or terms prohibiting embedding (or mark `embedPermitted: false` with `playbackType: 'external'`).
2. Add the provider's legal, attribution, and licence metadata to `src/providers/registry.ts` and `scripts/build-catalog.mjs`.
3. Implement a modular normalizer in `src/providers/adapters/` or `scripts/build-catalog.mjs`.
4. Run `npm test` and `npm run catalog:verify` to validate coordinates, HTTPS compliance, and live reachability.

---

## Deploying to Vercel (Free Hobby Tier)

WorldCam is designed specifically for zero-cost deployment on **Vercel Hobby**:
- Framework Preset: **Next.js**
- Root Directory: `/`
- Production Branch: `main`
- Required Environment Variables: **None**

---

## Licence

Source code is released under the [MIT License](LICENSE). Camera feeds, snapshots, and geolocation datasets remain subject to the licences and terms of their respective operators—see [`docs/CAMERA_SOURCES.md`](docs/CAMERA_SOURCES.md).
