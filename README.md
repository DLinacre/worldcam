# WorldCam 🌍 (v2.2 — Playback Verification, Reliability & First-Use UX)

**WorldCam** is an open-source, installable 3D global & UK regional webcam explorer built with **Next.js 16**, **React 19**, **TypeScript**, **Tailwind CSS**, **MapLibre GL JS**, and **HLS.js**.

WorldCam connects **directly from your browser** to audited public-domain, scientific, municipal, and open-government camera feeds across all **7 continents** and all **4 UK nations**—requiring **zero API keys**, **zero user accounts**, **zero required environment variables**, and **zero server-side media proxying**.

---

## Coverage, Verification Tiers & Delivery Transparency (`v2.2.0`)

WorldCam `v2.2` strictly separates **proven continuous live video streams** from **embed-permitted third-party players**, **timed-refreshing MP4 video clips**, **non-refreshing looping MP4 clips**, **periodic camera snapshots**, **official external-portal links**, and **known upstream outages**. WorldCam never claims continuous live status based solely on a thumbnail, an `oEmbed` response, `iframe.onload`, or a recorded/looping video clip, and never counts `external_only` links as playable. Exact metrics are computed deterministically in `public/data/catalog.json` and exposed via `GET /api/health`:

| Metric | Empirical Count | Description |
| --- | ---: | --- |
| **Registered Public Cameras** | **8,144** | Pole-deduplicated geographic camera records (`providerId + rounded coordinates`) |
| **In-Page Playable / Embeddable Feeds** | **6,864** | `533` continuous live video + `81` embed-permitted players + `807` MP4 clips + `5,443` snapshots |
| ↳ **Continuous Live Video (`continuous_live_verified`)** | **533** | Empirically verified frame/time progression in headless Chromium (`503` `HLS .m3u8` + `27` `MJPEG` + `3` child-frame `<video>` live embeds) |
| ↳ **Embed-Permitted Players (`embed_permitted`)** | **81** | Active YouTube live streams whose channel owner permits embedding (`oEmbed 200`, live status checked, mounted via YouTube IFrame Player API; badged `UNVERIFIED` rather than `LIVE VIDEO` where cloud runner IP anti-bot gating prevented headless stream decoding) |
| ↳ **Timed Refreshing MP4 Video Clips** | **799** | Short periodic `MP4` traffic clips (`TfL JamCams`, `refreshSeconds: 300`) reloaded automatically with cache-busting, backoff, and stale-feed indicators (`REFRESHING VIDEO CLIP`) |
| ↳ **Looping MP4 Video Clips** | **8** | `MP4` traffic clips without a guaranteed provider refresh cadence (`Hessen Mobil`), honestly labelled `LOOPING VIDEO CLIP` |
| ↳ **Periodic Snapshots (`playback_verified`)** | **5,443** | Updating still cameras (`5,441` static HTTPS stills + `2` dynamic API stills via Singapore `data.gov.sg`) |
| **Official External-Link Only** | **41** | Operator-restricted portals (`40` `metadata_verified`, including `gb-sw-cornwall-st-ives` `oEmbed 401`, plus `1` `player_loaded` `rtsp.me` embed without confirmed frame progression) — **never counted as playable** |
| **Known Upstream Outages (`unavailable`)** | **1,239** | Cameras detected offline, ended/removed on YouTube (`LIVE_STREAM_OFFLINE` / unavailable recording), seasonal, or cross-origin blocked (`unverified`) |
| **Global Footprint** | **31** | **31 countries & territories** across all **7 continents** (`AQ`, `AF`, `AS`, `EU`, `NA`, `OC`, `SA`) and **54 audited providers** |

### 6-Level Playback Verification Breakdown (`8,144` Total)

| Verification Level | Count | Evidence Required |
| --- | ---: | --- |
| `continuous_live_verified` | **533** | Real browser HLS segment / MJPEG stream / child-frame `<video>` `currentTime` progression confirmed |
| `playback_verified` | **6,250** | Real browser `<img naturalWidth > 0>`, dynamic open-API resolution, or `<video>` MP4 clip decode confirmed (`807` MP4 + `5,443` snapshots) |
| `player_loaded` | **1** | Third-party embed player DOM loaded cleanly without XFO/CSP block, but video progression was not confirmed (`gb-ni-rniyc-belfast-lough` -> `external_only`) |
| `embed_permitted` | **81** | Channel owner explicitly permits embedding (`oEmbed 200 OK`, not `LIVE_STREAM_OFFLINE`), mounted via YouTube IFrame Player API (`browserVerified: false`) |
| `thumbnail_verified` | **0** | Legacy thumbnail-only tier superseded by YouTube IFrame Player API + watch-page inspection |
| `metadata_verified` | **40** | Verified official operator external portal URL (`status: "external_only"`) |
| `unverified` (`unavailable`) | **1,239** | Upstream offline, ended live broadcast, or failed browser playback check |

---

## United Kingdom, England, Yorkshire & Barnsley Coverage (`v2.2`)

Compared against the corrected **`v2.0` UK baseline of `800` registered UK cameras (`London` TfL JamCams: `799` verified playable and `1` unavailable)**, WorldCam `v2.2` provides **`948` registered UK cameras (`913` in-page playable + `32` official external links + `3` unavailable)** across **all 4 UK nations**, **all 9 English regions**, and **all 4 Yorkshire sub-regions**:

| UK Scope | Registered | Playable In-Page | Continuous Live | Embed Permitted | Refreshing Clips | Snapshots | External Links | Unavailable |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **United Kingdom (All 4 Nations)** | **948** | **913** | **4** | **51** | **799** | **59** | **32** | **3** |
| **England (All 9 Regions)** | **897** | **876** | **3** | **39** | **799** | **35** | **18** | **3** |
| **Wales** (`Traffic Wales OGL` + embeds) | **29** | **29** | **0** | **6** | **0** | **23** | **0** | **0** |
| **Scotland** (Embeds + snapshot + `Traffic Scotland`) | **9** | **7** | **0** | **6** | **0** | **1** | **2** | **0** |
| **Northern Ireland** (Bangor Abbey live + `TrafficWatchNI`) | **13** | **1** | **1** | **0** | **0** | **0** | **12** | **0** |
| **Yorkshire & the Humber (All 4 Sub-Regions)** | **54** | **39** | **3** | **11** | **0** | **25** | **14** | **1** |
| ↳ *South Yorkshire* (Barnsley M1/Penistone links + Sheffield Wincobank 4K & Peak District) | *10* | *3* | *0* | *3* | *0* | *0* | *7* | *0* |
| ↳ *West Yorkshire* (Leeds Parkinson Tower Cams 1 & 2, Wakefield Cathedral, Bradford) | *9* | *6* | *2* | *4* | *0* | *0* | *3* | *0* |
| ↳ *North Yorkshire* (24 North Yorkshire Council OGL stills + Visit Thirsk HLS + York/NYMR) | *32* | *30* | *1* | *4* | *0* | *25* | *2* | *0* |
| ↳ *East Riding of Yorkshire* (M62/Humber portals + Bridlington Bay offline) | *3* | *0* | *0* | *0* | *0* | *0* | *2* | *1* |

### Barnsley (`53.5526, -1.4797`) First-Use Experience & Proximity Rings
- **First-Use Default**: Brand-new visitors land on the **Barnsley (`50 km` radius, nearest-first sorting)** preset with zero automatic browser geolocation prompts (`Near Me` remains strictly opt-in). Any user-selected preset (`World`, `UK`, `England`, `Yorkshire`, `South Yorkshire`, `Barnsley`) is persisted in `localStorage` (`worldcam:region-pref:v1`) and is never overwritten on reload; shareable deep links (`?cam=...`, `?preset=...`) always take precedence.
- **Within 10 km of Barnsley**: `3` official National Highways M1 motorway cameras (`J36 Tankersley`, `J37 Dodworth`, `J38 Haigh`) surfaced honestly as **`OFFICIAL EXTERNAL LINK`** (`0` counted as playable).
- **Within 25 km of Barnsley**: **`14` registered (`5` in-page playable [`5` embed-permitted, nearest at `14.5 km` Wakefield Cathedral & `15.6 km` Sheffield Wincobank Hill 4K] + `9` official external links)**.
- **Within 50 km of Barnsley**: **`24` registered (`13` in-page playable: `2` continuous live video [Leeds Parkinson Tower Cams 1 & 2 at `28.8 km`] + `8` embed-permitted + `3` open-data snapshots, plus `11` official external links)**.
- **Within 100 km of Barnsley**: **`50` registered (`36` in-page playable: `3` continuous live video + `13` embed-permitted + `20` snapshots, plus `14` official external links)**.
- **Within 200 km of Barnsley**: **`78` registered (`60` in-page playable: `3` continuous live video + `23` embed-permitted + `34` snapshots, plus `17` official external links and `1` unavailable)**.

See [`docs/CAMERA_SOURCES.md`](docs/CAMERA_SOURCES.md) for the complete source-by-source UK & global licensing audit and documented exclusions.

---

## Reproducible Data Pipeline, Freshness & Least-Privilege CI

1. **Cryptographically Locked Upstream Sources (`data/upstream/sources-lock.json`)**
   - Upstream open-source catalogs are pinned by immutable 40-character Git commit SHA and verified against SHA-256 tarball digests (`npm run catalog:build`).
2. **Headless Chromium + YouTube IFrame Player API Verification (`scripts/verify-live-sources.mjs`)**
   - Verifies `<img naturalWidth>`, `<video>` decode & playback progression, `Hls.Events.LEVEL_LOADED / FRAG_LOADED`, YouTube IFrame Player API (`YT.Player` `onReady`, `onStateChange`, `onError`, video ID match, watch-page `LIVE_STREAM_OFFLINE` & `playableInEmbed` checks, and child-frame DOM error inspection), non-YouTube embed `X-Frame-Options` / CSP `frame-ancestors` + child-frame `<video>` `currentTime` progression, and live `api.data.gov.sg` resolution.
   - Tracks `lastVerifiedAt`, `lastSuccessAt`, `nextCheckAfter`, and `sourceFingerprint`; supports `--stale-only`, `--unverified-only` (including newly added, modified, or expired records), `--playback-type`, and `--skip-unchanged-timestamps` to avoid noisy no-op diffs.
3. **Least-Privilege Workflows (`.github/workflows/ci.yml`, `.github/workflows/verify-cameras.yml`)**
   - `ci.yml` runs strictly with `permissions: contents: read`.
   - `verify-cameras.yml` runs browser verification in an isolated read-only job and, on scheduled runs with meaningful status/tier changes, opens a reviewable data-update Pull Request rather than silently mutating `main`.

---

## Local Development & Verification Commands

WorldCam requires **Node.js 22+** (`26.x` recommended in CI & Vercel) and **zero environment variables**.

```bash
npm ci                                        # Install clean dependencies
npm run catalog:build                         # Deterministically build public/data/catalog.json
node scripts/build-catalog.mjs --validate-only # Validate schema, URLs, licences & summary invariants
npm run typecheck                             # TypeScript strict check
npm run lint                                  # ESLint flat-config check (src, tests, scripts)
npm test                                      # Vitest unit, API route, component & catalog integrity suite
npm run build                                 # Production Next.js build
npm run test:e2e                              # Playwright Desktop Chromium & Mobile Android E2E suite
npm run catalog:verify                        # Headless Playwright Chromium + YT IFrame API + hls.js verifier
```

---

## Deploying to Vercel

WorldCam runs out-of-the-box on **Vercel Hobby**:
- **Framework Preset**: Next.js
- **Node.js Version**: `26.x`
- **Production Branch**: `main`
- **Environment Variables Required**: None
