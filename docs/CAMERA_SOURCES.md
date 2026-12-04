# WorldCam Camera Sources, Licences & Attribution Audit

WorldCam aggregates **only genuine, publicly documented open-data, scientific, and public-sector camera feeds** that require **zero API keys**, **zero user registration**, and **zero stream proxying**.

- **Last Full Catalog Verification**: `2026-12-04T10:00:00Z`
- **Registered Public Cameras**: `7,801` (pole-deduplicated real geographic coordinates)
- **Verified Playable In-Page Feeds**: `7,789` (`7,781` direct HTTPS + `8` live dynamic open-API feeds)
- **Official External-Link Only Cameras**: `11` (embedding restricted by operator terms or served over plain HTTP)
- **Known Operator-Reported Outages**: `1` (ESO Extremely Large Telescope Cerro Armazones webcam, reported non-operational by ESO since 12 August 2026)
- **Supported Countries & Territories**: `22` across all `7` continents

---

## Compliance & Non-Circumvention Policy

1. **No Proxying or Redistribution**: All playable streams and snapshots load directly in the viewer's browser from the operator's official `https://` origin. WorldCam runs zero media proxies.
2. **Respect for Operator Terms & Security Headers**:
   - Where an operator permits open reuse (Public Domain, CC BY 4.0, OGL, NLOD 2.0, GeoNutzV, Singapore Open Data Licence, DATA.GOV.HK, or official YouTube embeds), WorldCam renders the stream directly with prominent attribution and licence links.
   - Where an operator restricts external auto-refresh or redistribution (e.g. **INGV Osservatorio Etneo**, **SANParks**) or serves plain `http://` streams (**Cirebon Dishub**), `embedPermitted` is set to `false` and WorldCam links cleanly to the official public source page.
3. **Zero Credentials or Expiring Tokens**: WorldCam rejects URLs containing API keys, session tokens, or basic-auth credentials (`src/lib/validation.ts`).

---

## Registered Providers (`public/data/providers.json`)

| Provider ID | Country | Operator | Licence / Terms | Embed Permitted | Playback Format(s) | Attribution |
| --- | --- | --- | --- | --- | --- | --- |
| `nps-us` | US | U.S. National Park Service | US Public Domain (17 U.S.C. § 105) | Yes | `image` | Courtesy of U.S. National Park Service |
| `usgs-volcanoes` | US, MP | U.S. Geological Survey (VHP) | US Public Domain (17 U.S.C. § 105) | Yes | `image` | U.S. Geological Survey (USGS) Volcano Hazards Program |
| `usgs-hivis` | US, PR, GU | U.S. Geological Survey (Water) | US Public Domain (17 U.S.C. § 105) | Yes | `image` | U.S. Geological Survey (USGS) HIVIS |
| `noaa-gml` | AQ, US | NOAA Global Monitoring Laboratory | US Public Domain (17 U.S.C. § 105) | Yes | `image` | NOAA Global Monitoring Laboratory (GML) |
| `eso-cl` | CL | European Southern Observatory | CC BY 4.0 | Yes | `image` (`1` `unavailable`) | Credit: ESO (European Southern Observatory) |
| `tfl-jamcams` | GB | Transport for London (TfL) | UK Open Government Licence v2.0 | Yes | `mp4`, `image` | Powered by TfL Open Data · Contains OS data © Crown copyright |
| `digitraffic-fi` | FI | Fintraffic Tie Oy | CC BY 4.0 | Yes | `image` | Traffic Management Finland / Fintraffic Digitraffic (CC BY 4.0) |
| `vegvesen-no` | NO | Statens vegvesen | NLOD 2.0 | Yes | `hls` | © Statens vegvesen (NLOD 2.0) |
| `vegagerdin-is` | IS | Vegagerðin | Vegagerðin Open Data | Yes | `image` | Source: Vegagerðin — Icelandic Road and Coastal Administration |
| `dwd-de` | DE | Deutscher Wetterdienst (DWD) | GeoNutzV / CC BY 4.0 | Yes | `image` | Source: Deutscher Wetterdienst (DWD) |
| `hessen-mobil-de` | DE | Hessen Mobil | Public Traffic Information | Yes | `mp4` | © Hessen Mobil — Straßen- und Verkehrsmanagement |
| `drivebc-ca` | CA | BC Ministry of Transportation | Open Government Licence – BC | Yes | `image` | Open Government Licence – British Columbia (DriveBC) |
| `lta-sg` | SG | Land Transport Authority / GovTech | Singapore Open Data Licence v1.0 | Yes | `image` (Dynamic API) | Traffic Images accessed from data.gov.sg / LTA Singapore |
| `hktd-hk` | HK | HKSAR Transport Department | DATA.GOV.HK Open Data Terms | Yes | `image` | Transport Department, HKSAR Government via DATA.GOV.HK |
| `keelung-tw` | TW | Keelung City Government / TDX | Taiwan Open Gov Data License v1.0 | Yes | `mjpeg` | Keelung City Government Open Traffic Data |
| `kyoto-tourism-jp` | JP | Kyoto City Tourism Association | Official YouTube Public Embed | Yes | `embed` | Kyoto City Tourism Association (DMO KYOTO) |
| `osaka-rivers-jp` | JP | Osaka Prefectural Government | Public Disaster Prevention Info | Yes | `image` | 大阪府河川防災情報 (Osaka Prefecture River Portal) |
| `hyogo-rivers-jp` | JP | Hyogo Prefectural Government | Public Disaster Prevention Info | Yes | `image` | 兵庫県河川監視システム (Hyogo Prefecture River System) |
| `doh-th` | TH | Department of Highways Thailand | Public Sector Highway Info | Yes | `hls` | Department of Highways (DOH) Thailand |
| `dishub-id` | ID | Municipal Dishub Agencies | Municipal Public Traffic Info | Yes | `hls` | Dinas Perhubungan (Dishub) Municipal CCTV, Indonesia |
| `dishub-cirebon-id` | ID | Dishub Kota Cirebon | Municipal Info (Plain HTTP) | **No** (HTTP) | `external` | Dinas Perhubungan Kota Cirebon |
| `nsw-traffic-au` | AU | Transport for NSW | CC BY 4.0 Australia | Yes | `image` | © State of New South Wales (Transport for NSW) — CC BY 4.0 |
| `qld-traffic-au` | AU | Queensland TMR | CC BY 4.0 Australia | Yes | `image` | © State of Queensland (TMR) — CC BY 4.0 |
| `nzta-nz` | NZ | NZ Transport Agency Waka Kotahi | CC BY 4.0 | Yes | `image` | Source: NZ Transport Agency Waka Kotahi (CC BY 4.0) |
| `ingv-it` | IT | INGV Osservatorio Etneo | Institutional Terms (No auto-refresh) | **No** | `external` | Istituto Nazionale di Geofisica e Vulcanologia (INGV-OE) |
| `sanparks-za` | ZA | South African National Parks | SANParks Portal Copyright | **No** | `external` | South African National Parks (SANParks) |
| `caltrans-hls` | US | California DOT (Caltrans) | California Public Records | Yes | `hls`, `image` | California Department of Transportation (Caltrans) |
| `us-dot-hls` | US | VDOT, MnDOT, Iowa DOT, MDSHA, SDOT, LADOTD, DelDOT, HDOT | State Public Data · Catalog CC BY 4.0 | Yes | `hls` | Respective US State DOTs · Curated by Live Environment Streams (CC BY 4.0) |
| `nycdot-us` | US | New York City DOT | NYC Open Data / Public Service | Yes | `image` | New York City Department of Transportation (NYC DOT) |
| `wsdot-odot-us` | US | WSDOT & Oregon DOT | Public Traffic Information | Yes | `image` | Washington State DOT (WSDOT) / Oregon DOT (TripCheck) |

---

## Upstream Open-Source Research Acknowledgements

- **[Live Environment Streams](https://github.com/william-ricchiuti/Live-Environment-Streams)** (`CC BY 4.0` dataset, `MIT` scripts by William Ricchiuti): Used as an upstream reference for public-sector HLS, MJPEG, and MP4 endpoints across US state DOTs, Norway (`Statens vegvesen`), Germany (`Hessen Mobil`), Taiwan (`Keelung City`), Thailand (`DOH`), and Indonesia (`Dishub`).
- **[Globescope](https://github.com/thevibegarage/globescope)** & **[Open Webcam Atlas](https://github.com/jaydenbarnescs-tech/open-webcam-atlas)** (`MIT`): Consulted for keyless open-government endpoint schemas (`TfL`, `Digitraffic`, `HKTD`, `NZTA`, `DriveBC`, `LTA Singapore`, `Kyoto Tourism`). Unlike proxy-based designs, WorldCam connects directly from the client browser without server-side stream proxying.
- **Basemap Vector Tiles**: Provided by **CARTO** (`Dark Matter` & `Positron`) using **OpenStreetMap** data (`© OpenStreetMap contributors © CARTO`).

---

## Sources Intentionally Excluded

To remain 100% free, keyless, and legally compliant, WorldCam intentionally excludes:
- **Windy Webcams API**: Requires a registered API key, imposes commercial/tier restrictions, and serves short-lived 15-minute player tokens.
- **foto-webcam.eu**: Terms explicitly require prior written consent before third-party integration.
- **Weathernews Japan / Private Commercial Networks**: Non-open commercial copyright terms.
- **Session-Gated 511 Portals (`511on.ca`, `511.alberta.ca`)**: Require interactive session cookies or block direct keyless browser access.
