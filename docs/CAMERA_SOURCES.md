# WorldCam Camera Sources, Licences & Attribution Audit (v2.1)

WorldCam aggregates **only genuine, publicly documented open-data, scientific, municipal, and public-sector camera feeds** that require **zero API keys**, **zero user registration**, and **zero server-side media proxying**.

- **Catalog Schema Version**: `2.1.0`
- **Authoritative Provider Registry**: [`data/upstream/providers-registry.json`](../data/upstream/providers-registry.json) (synced to `public/data/providers.json` and `src/data/providers.ts`)
- **UK & Regional Expansion Dataset**: [`data/upstream/uk-expansion.json`](../data/upstream/uk-expansion.json) (`147` curated UK camera feeds covering Barnsley, all 4 Yorkshire sub-regions, all 9 English regions, and all 4 UK nations)
- **Cryptographic Archive Lockfile**: [`data/upstream/sources-lock.json`](../data/upstream/sources-lock.json)
- **Global Footprint**: **54 audited providers** across **31 countries & territories** and all **7 continents** (`Antarctica`, `Africa`, `Asia`, `Europe`, `North America`, `Oceania`, `South America`)

---

## Legal, Hotlink & Non-Circumvention Policy

1. **Direct Browser Connection (Zero Proxying)**: Every in-page playable stream (`hls`, `mp4`, `mjpeg`, `image`, `embed`) loads directly in the viewer's browser from the operator's `https://` origin. WorldCam never proxies, restreams, or rebroadcasts third-party media.
2. **Truthful Delivery Classification**:
   - **`LIVE VIDEO`**: Continuous real-time video streams (`hls`, `mjpeg`, or authorised public live `embed` players).
   - **`REFRESHING VIDEO CLIP`**: Short periodic `mp4` traffic clips updated every few minutes (such as TfL London JamCams and Hessen Mobil).
   - **`PERIODIC SNAPSHOT`**: Still open-data camera frames (`image`) refreshed on an operator cadence.
   - **`OFFICIAL EXTERNAL LINK`**: Real public cameras whose operators disallow third-party hotlinking or iframe embedding (`embedPermitted: false`, `playbackType: "external"`).
3. **Strict Terms-of-Use Enforcement & Audited Exclusions**:
   - **National Highways (`national-highways-uk`)**: HETC & Traffic England terms prohibit unauthorized rebroadcasting of raw camera stills; M1 J34–J38 (Barnsley/Meadowhall/Haigh), M18, A1(M), M62, and A63 strategic road cameras are cataloged strictly as `external` links to `https://www.trafficengland.com/`.
   - **Traffic Scotland (`uk-restricted-portals`)**: Transport Scotland copyright prohibits direct image hotlinking; cataloged strictly as `external` links to `https://www.traffic.gov.scot/traffic-cameras`.
   - **Farson Digital Watercams (`Penistone River Don`), University of Sheffield (`Sheffield Cathedral Peregrines`), Virtual Huddersfield, Quayside Whitby (`uk-restricted-portals`)**: Proprietary player/copyright terms prohibit direct embedding; cataloged honestly as `external` links.
   - **Open Data Nottingham (`data.nottinghamtravelwise.org.uk`)**: Raw CCTV snapshots are served exclusively over plain `http://` (connection refused on `https://`), causing Mixed-Content blocks on HTTPS origins; linked honestly via `https://www.nottinghamtravelwise.org.uk/roadworks-and-map/` (`external`).
   - **Explicitly Excluded Non-Compliant UK Sources**:
     - `http://cam3.nmtf.co.uk/` (Barnsley NMTF Market camera): Offline since May 2026 and plain `http://`.
     - `hants.gov.uk/cctv/WCAM*.jpg` (legacy Hampshire ROMANSE stills): Retired upstream (`0/12` in headless Chromium); excluded.
     - `camsecure.co.uk` / `camsecure.uk` streams (e.g., Ballyholme Yacht Club): Clause 3 of Camsecure Terms & Conditions prohibits third-party reproduction without written consent; linked strictly as `external` (`https://ballyholme.com/`).
     - North Yorkshire Moors Railway (`NYMR`) paid `Members only` YouTube streams (`9` cameras gated behind £1.99/mo membership): Excluded; the public `Goathland Bank - FreeCam` (`ghbeH7J-Uik`) disables third-party YouTube embedding (`oEmbed 401`) and is linked as `external`.
     - `blacksabbathbench.co.uk` (Birmingham): Excluded due to mandatory email-gate registration wall.
     - `wheeldale-hotel.co.uk` raw `http://213.123.122.163:*` MJPEG socket: Excluded from direct embedding due to plain-HTTP mixed content (`external` link only).
   - **NYC DOT (`nycdot-us`)**, **Western Wall (`westernwall-il`)**, **INGV (`ingv-it`)**, **SANParks (`sanparks-za`)**, **Dishub Kota Cirebon (`dishub-cirebon-id`)**: Strictly `external` only.
   - **`webcamromania.ro`**: Completely excluded because its Terms & Conditions (`termeni-si-conditii`) prohibit third-party hotlinking and embedding.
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
