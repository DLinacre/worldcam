# WorldCam Camera Sources, Licences, Verification Tiers & Attribution Audit (`v2.2`)

WorldCam aggregates **only genuine, publicly documented open-data, scientific, municipal, and public-sector camera feeds** that require **zero API keys**, **zero user registration**, and **zero server-side media proxying**.

- **Catalog Schema Version**: `2.2.0`
- **Authoritative Provider Registry**: [`data/upstream/providers-registry.json`](../data/upstream/providers-registry.json) (synced to `public/data/providers.json` and `src/data/providers.ts`)
- **UK & Regional Expansion Dataset**: [`data/upstream/uk-expansion.json`](../data/upstream/uk-expansion.json) (`148` curated UK camera entries; combined with `800` London TfL JamCams = `948` total registered UK cameras, vs the corrected `v2.0` UK baseline of `800` registered, `799` verified playable, and `1` unavailable)
- **Empirical Verification Store**: [`data/upstream/verification-results.json`](../data/upstream/verification-results.json) (`lastVerifiedAt`, `lastSuccessAt`, `nextCheckAfter`, `sourceFingerprint`, `verificationMethod`, `verificationLevel`)
- **Cryptographic Archive Lockfile**: [`data/upstream/sources-lock.json`](../data/upstream/sources-lock.json)
- **Global Footprint**: **54 audited providers** across **31 countries & territories** and all **7 continents** (`Antarctica`, `Africa`, `Asia`, `Europe`, `North America`, `Oceania`, `South America`)

---

## Legal, Hotlink, Verification & Non-Circumvention Policy

1. **Direct Browser Connection (Zero Proxying)**: Every in-page stream (`hls`, `mp4`, `mjpeg`, `image`, `embed`) loads directly in the viewer's browser from the operator's `https://` origin. WorldCam never proxies, restreams, or rebroadcasts third-party media.
2. **Truthful Delivery Labels & 6-Level Verification Model**:
   - **`LIVE VIDEO` (`continuous_live_verified`, `533` cameras)**: Continuous real-time video streams where headless Chromium confirmed active HLS media segments, MJPEG stream frames, or child-frame `<video>` `currentTime` progression (`503` HLS + `27` MJPEG + `3` verified live embeds: University of Leeds Parkinson Tower Cams 1 & 2 and Bangor Abbey). Never claimed from `oEmbed`, thumbnails, or `iframe.onload` alone.
   - **`UNVERIFIED` / `Embedded Player (Unverified Live)` (`embed_permitted`, `81` cameras)**: Active YouTube live broadcasts whose channel owner permits third-party embedding (`oEmbed 200 OK`, watch-page `playableInEmbed !== false`, and not `LIVE_STREAM_OFFLINE`), rendered via the official YouTube IFrame Player API (`YT.Player`) with runtime error recovery, while honestly badged as unverified in catalog totals where cloud runner IP anti-bot challenges prevented headless stream decoding.
   - **`REFRESHING VIDEO CLIP` (`playback_verified`, `799` cameras)**: Short periodic `mp4` traffic clips (`TfL JamCams`, `refreshSeconds: 300`) that WorldCam reloads on a timed schedule with cache-busting (`_wc_t`), exponential error backoff, manual refresh, and stale-feed indicators rather than looping a stale clip indefinitely.
   - **`LOOPING VIDEO CLIP` (`playback_verified`, `8` cameras)**: `mp4` traffic clips (`Hessen Mobil`) without a guaranteed upstream refresh interval, separated from timed-refreshing clips.
   - **`PERIODIC SNAPSHOT` (`playback_verified`, `5,443` cameras)**: Open-data still frames (`5,441` static HTTPS stills + `2` dynamic API stills via Singapore `data.gov.sg`) refreshed automatically with cache-busting.
   - **`OFFICIAL EXTERNAL LINK` (`41` cameras: `40` `metadata_verified` + `1` `player_loaded`)**: Real public cameras whose operators disallow third-party hotlinking/embedding (`National Highways`, `Traffic Scotland`, `TrafficWatchNI`, `Farson Digital`, `Camsecure`, `St Ives Harbour oEmbed 401`, `NYC DOT`, `INGV`, `SANParks`, `Western Wall`, plain-HTTP `Open Data Nottingham` / `Cirebon`) or where an embed loaded only a player shell without confirmed video progression (`gb-ni-rniyc-belfast-lough` `rtsp.me`). Never counted in playable totals.
   - **`OFFLINE` (`unverified`, `1,239` cameras)**: Cameras empirically detected offline, seasonal, or ended/unavailable on YouTube (`gb-eyorks-bridlington-bay` & `kyoto-tourism-qz2ghbe3zc0` `LIVE_STREAM_OFFLINE`; `gb-se-dover-strait`, `us-usgs-kilauea-live-yt`, `br-rio-copacabana-yt`, `za-tembe-elephant-park-yt`, and `kyoto-tourism-5ica9fip_ng` ended live stream recordings).
3. **Strict Terms-of-Use Enforcement & Audited UK Exclusions**:
   - **National Highways (`national-highways-uk`)**: HETC & Traffic England terms prohibit unauthorized rebroadcasting of raw camera stills; M1 J34–J38 (Barnsley/Dodworth/Tankersley/Haigh), M18, A1(M), M62, and A63 strategic road cameras are catalogued strictly as `external` links to `https://www.trafficengland.com/`.
   - **Traffic Scotland (`uk-restricted-portals`)** & **TrafficWatch Northern Ireland (`trafficwatch-ni-uk`)**: Catalogued strictly as `external` links.
   - **Farson Digital Watercams (`Penistone River Don`), University of Sheffield (`Sheffield Cathedral Peregrines`), Virtual Huddersfield, Quayside Whitby (`uk-restricted-portals`)**: Proprietary player/copyright terms prohibit direct embedding; catalogued strictly as `external` links.
   - **Explicitly Excluded Non-Compliant UK Sources**:
     - `http://cam3.nmtf.co.uk/` (Barnsley NMTF Market camera): Offline since May 2026 and plain `http://`.
     - `hants.gov.uk/cctv/WCAM*.jpg` (legacy Hampshire ROMANSE stills): Retired upstream (`0/12` in headless Chromium); excluded.
     - `camsecure.co.uk` / `camsecure.uk` streams: Clause 3 of Camsecure Terms & Conditions prohibits third-party reproduction without written consent; linked strictly as `external`.
     - North Yorkshire Moors Railway (`NYMR`) paid `Members only` YouTube streams (`9` cameras gated behind paid membership): Excluded; `Goathland Bank - FreeCam` (`ghbeH7J-Uik`, `oEmbed 401`) linked strictly as `external`.
     - `blacksabbathbench.co.uk` (Birmingham): Excluded due to mandatory email-gate registration wall.
     - `wheeldale-hotel.co.uk` raw `http://213.123.122.163:*` MJPEG socket: Excluded from direct embedding due to plain-HTTP mixed content (`external` link only).
   - **`webcamromania.ro`**: Completely excluded because its Terms & Conditions prohibit third-party hotlinking and embedding.
4. **Zero Credentials or Expiring Tokens**: `src/lib/validation.ts` rejects any URL containing `api_key`, `apikey`, `token`, `secret`, `password`, `auth=`, `sig=`, or basic-auth credentials.

---

## Audited Providers (`54` Total)

| Provider ID | Country | Operator | Licence / Terms | In-Page Embed | Primary Format(s) |
| --- | --- | --- | --- | :---: | --- |
| `nps-us` | US | U.S. National Park Service | US Public Domain (17 U.S.C. § 105) | Yes | `image` |
| `usgs-volcanoes` | US, MP | U.S. Geological Survey (VHP / HVO / AVO) | US Public Domain (17 U.S.C. § 105) | Yes | `image` |
| `usgs-hivis` | US, PR, GU | U.S. Geological Survey (HIVIS) | US Public Domain (17 U.S.C. § 105) | Yes | `image` |
| `noaa-gml` | AQ, US | NOAA Global Monitoring Laboratory | US Public Domain (17 U.S.C. § 105) | Yes | `image` |
| `eso-cl` | CL | European Southern Observatory (ESO) | CC BY 4.0 | Yes | `image` |
| `tfl-jamcams` | GB | Transport for London (TfL) | UK Open Government Licence v2.0 | Yes | `mp4`, `image` |
| `northyorks-uk` | GB | North Yorkshire Council | UK Open Government Licence v3.0 | Yes | `image` |
| `durham-uk` | GB | Durham County Council | UK Open Government Licence v3.0 | Yes | `image` |
| `traffic-wales-uk` | GB | Welsh Government — Traffic Wales | UK Open Government Licence v3.0 | Yes | `image` |
| `trafficwatch-ni-uk` | GB | Department for Infrastructure NI | OGL v3.0 (Cross-Origin Hotlink Restricted) | **No** | `external` |
| `yorkshire-live-uk` | GB | Yorkshire Civic, Cathedral, University & Tourism Operators | Official Public Live Stream / Embed | Yes | `hls`, `embed` |
| `railcam-uk` | GB | Railcam UK & Heritage Railways | Official YouTube Public Embed | Yes | `embed` |
| `england-live-uk` | GB | English Municipal, Harbour, Wildlife & Tourism Operators | Official YouTube Public Embed | Yes | `embed` |
| `scotland-wales-live-uk` | GB | Scottish, Welsh & Northern Irish Civic, Yacht Club, Harbour & Wildlife Operators | Official Public Live Embed | Yes | `embed` |
| `national-highways-uk` | GB | National Highways (Traffic England) | HETC Terms (No Direct Hotlinking) | **No** | `external` |
| `uk-restricted-portals` | GB | UK Road, Water, University & Municipal Portals | Operator Portal Terms (Official Link Only) | **No** | `external` |
| `digitraffic-fi` | FI | Fintraffic Tie Oy | CC BY 4.0 | Yes | `image` |
| `vegvesen-no` | NO | Statens vegvesen (Norway) | NLOD 2.0 | Yes | `image`, `hls` |
| `vegagerdin-is` | IS | Vegagerðin (Iceland) | Vegagerðin Open Data | Yes | `image` |
| `dwd-de` | DE | Deutscher Wetterdienst (DWD) | GeoNutzV / CC BY 4.0 | Yes | `image` |
| `hessen-mobil-de` | DE | Hessen Mobil | Public Traffic Information | Yes | `mp4` |
| `drivebc-ca` | CA | BC Ministry of Transportation (DriveBC) | Open Government Licence – BC | Yes | `image` |
| `calgary-ca` | CA | City of Calgary Transportation | Open Government Licence – City of Calgary | Yes | `image` |
| `lta-sg` | SG | Land Transport Authority / GovTech | Singapore Open Data Licence v1.0 | Yes | `image` (Dynamic API) |
| `hktd-hk` | HK | HKSAR Transport Department | DATA.GOV.HK Open Data Terms | Yes | `image` |
| `keelung-tw` | TW | Keelung City Government | Taiwan Open Gov Data License v1.0 | Yes | `mjpeg` |
| `taiwan-cwa-tw` | TW | Central Weather Administration / National Parks | Taiwan Open Gov Data / YouTube Embed | Yes | `embed` |
| `kyoto-tourism-jp` | JP | Kyoto City Tourism Association | Official YouTube Public Embed | Yes | `embed` |
| `japan-landmarks-jp` | JP | Japanese Municipal & Observatory Channels | Official YouTube Public Embed | Yes | `embed` |
| `osaka-rivers-jp` | JP | Osaka Prefectural Government | Public Disaster Prevention Info | Yes | `image` |
| `hyogo-rivers-jp` | JP | Hyogo Prefectural Government | Public Disaster Prevention Info | Yes | `image` |
| `doh-th` | TH | Department of Highways Thailand | Public Sector Highway Info | Yes | `hls` |
| `dishub-id` | ID | Municipal Dishub Agencies (Indonesia) | Municipal Public Traffic Info | Yes | `hls` |
| `dishub-cirebon-id` | ID | Dishub Kota Cirebon | Municipal Info (Plain HTTP) | **No** | `external` |
| `nsw-traffic-au` | AU | Transport for NSW | CC BY 4.0 Australia | Yes | `image` |
| `qld-traffic-au` | AU | Queensland Dept of Transport & Main Roads | CC BY 4.0 Australia | Yes | `image` |
| `nzta-nz` | NZ | NZ Transport Agency Waka Kotahi | CC BY 4.0 | Yes | `image` |
| `opendatahub-it` | IT | OpenDataHub / Autobrennero A22 | CC0 1.0 Public Domain | Yes | `image` |
| `tallinn-ee` | EE | City of Tallinn Transport Department | Tallinn Open Municipal Data | Yes | `image` |
| `siata-co` | CO | SIATA — Área Metropolitana Valle de Aburrá | Public Environmental Data (Medellín) | Yes | `image` |
| `africam-za` | ZA | Africam Wildlife Conservation | Official YouTube Public Embed | Yes | `embed` |
| `namibia-wildlife-na` | NA | NamibiaCam Wildlife Waterholes | Official YouTube Public Embed | Yes | `embed` |
| `kenya-wildlife-ke` | KE | explore.org / Mpala Research Centre | Official YouTube Public Embed | Yes | `embed` |
| `brazil-landmarks-br` | BR | Brazilian Aviation & Observatory Channels | Official YouTube Public Embed | Yes | `embed` |
| `nasa-iss` | US | NASA | US Public Domain (17 U.S.C. § 105) | Yes | `embed` |
| `panama-canal-pa` | PA | Panama Maritime Live Stream | Official YouTube Public Embed | Yes | `embed` |
| `europe-landmarks-eu` | NL, IE, IT, CH, ES | Municipal & Tourism Live Channels | Official YouTube Public Embed | Yes | `embed` |
| `westernwall-il` | IL | Western Wall Heritage Foundation | Official Portal Copyright | **No** | `external` |
| `ingv-it` | IT | INGV Osservatorio Etneo | Institutional Terms (No auto-refresh) | **No** | `external` |
| `sanparks-za` | ZA | South African National Parks | SANParks Portal Copyright | **No** | `external` |
| `caltrans-hls` | US | California DOT (Caltrans) | California Public Records | Yes | `hls`, `image` |
| `us-dot-hls` | US | VDOT, MnDOT, Iowa DOT, MDSHA, SDOT, LADOTD, DelDOT, HDOT | State Public Data · Catalog CC BY 4.0 | Yes | `hls` |
| `nycdot-us` | US | New York City DOT | NYC Terms (No Direct Hotlinking) | **No** | `external` |
| `wsdot-odot-us` | US | WSDOT & Oregon DOT (TripCheck) | Public Traffic Information | Yes | `image` |

---

## Pinned Upstream Archives (`data/upstream/sources-lock.json`)

- **`william-ricchiuti/Live-Environment-Streams`** (`b08c64a2c20e12d42daeb84f997a330a32e1ba22`, `CC BY 4.0` data / `MIT` code)
- **`jaydenbarnescs-tech/open-webcam-atlas`** (`a4d579a293b0a1a05008ba82eb2e83c20155b708`, `MIT`)
- **`jagrut-thorat/Gods-eye-view`** (`f160718889d4749a68b2d56e9c80200b32c6bc4c`, `MIT`)
