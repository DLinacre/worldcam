export interface GazetteerPlace {
  name: string;
  country: string;
  countryCode: string;
  lat: number;
  lon: number;
  zoom: number;
  kind: 'country' | 'region' | 'city' | 'landmark';
  aliases?: string[];
}

/**
 * Built-in keyless gazetteer for instant offline & online 3D Globe Fly-To navigation.
 * Includes deep UK, England, and Yorkshire coverage (Barnsley, South/West/North/East Yorkshire,
 * National Parks, Scotland, Wales, Northern Ireland) alongside global countries, cities, and landmarks.
 */
export const GAZETTEER_PLACES: GazetteerPlace[] = [
  // ===========================================================================
  // UK Nations & Yorkshire Regions
  // ===========================================================================
  { name: 'United Kingdom', country: 'United Kingdom', countryCode: 'GB', lat: 54.25, lon: -2.5, zoom: 5.3, kind: 'country', aliases: ['uk', 'great britain', 'britain'] },
  { name: 'England', country: 'United Kingdom', countryCode: 'GB', lat: 52.85, lon: -1.48, zoom: 6.0, kind: 'region', aliases: ['english'] },
  { name: 'Scotland', country: 'United Kingdom', countryCode: 'GB', lat: 56.8, lon: -4.2, zoom: 6.1, kind: 'region', aliases: ['alba', 'scottish highlands'] },
  { name: 'Wales (Cymru)', country: 'United Kingdom', countryCode: 'GB', lat: 52.3, lon: -3.7, zoom: 7.0, kind: 'region', aliases: ['wales', 'cymru'] },
  { name: 'Northern Ireland', country: 'United Kingdom', countryCode: 'GB', lat: 54.65, lon: -6.6, zoom: 7.5, kind: 'region', aliases: ['ni', 'ulster'] },
  { name: 'Yorkshire & The Humber', country: 'United Kingdom', countryCode: 'GB', lat: 53.96, lon: -1.35, zoom: 7.8, kind: 'region', aliases: ['yorkshire', 'gods own county'] },
  { name: 'South Yorkshire', country: 'United Kingdom', countryCode: 'GB', lat: 53.495, lon: -1.42, zoom: 9.5, kind: 'region', aliases: ['syorks'] },
  { name: 'West Yorkshire', country: 'United Kingdom', countryCode: 'GB', lat: 53.76, lon: -1.72, zoom: 9.3, kind: 'region', aliases: ['wyorks'] },
  { name: 'North Yorkshire', country: 'United Kingdom', countryCode: 'GB', lat: 54.18, lon: -1.45, zoom: 8.3, kind: 'region', aliases: ['nyorks'] },
  { name: 'East Riding of Yorkshire', country: 'United Kingdom', countryCode: 'GB', lat: 53.88, lon: -0.45, zoom: 9.1, kind: 'region', aliases: ['east yorkshire', 'humberside'] },

  // ===========================================================================
  // Barnsley & South Yorkshire Towns
  // ===========================================================================
  { name: 'Barnsley', country: 'United Kingdom', countryCode: 'GB', lat: 53.5526, lon: -1.4797, zoom: 11.4, kind: 'city', aliases: ['s70', 's71', 's72', 's73', 's74', 's75', 'tarn'] },
  { name: 'Penistone (Barnsley)', country: 'United Kingdom', countryCode: 'GB', lat: 53.525, lon: -1.629, zoom: 12.2, kind: 'city', aliases: ['s36', 'river don'] },
  { name: 'Dodworth (Barnsley)', country: 'United Kingdom', countryCode: 'GB', lat: 53.5488, lon: -1.5226, zoom: 12.5, kind: 'city', aliases: ['m1 j37'] },
  { name: 'Hoyland & Tankersley (Barnsley)', country: 'United Kingdom', countryCode: 'GB', lat: 53.498, lon: -1.455, zoom: 12.2, kind: 'city', aliases: ['birdwell', 'm1 j36', 'elsecar'] },
  { name: 'Wombwell (Barnsley)', country: 'United Kingdom', countryCode: 'GB', lat: 53.519, lon: -1.401, zoom: 12.4, kind: 'city', aliases: ['darfield', 'dearness'] },
  { name: 'Cudworth & Royston (Barnsley)', country: 'United Kingdom', countryCode: 'GB', lat: 53.575, lon: -1.418, zoom: 12.2, kind: 'city', aliases: ['grimethorpe', 'shafton', 'brierley'] },
  { name: 'Sheffield', country: 'United Kingdom', countryCode: 'GB', lat: 53.3811, lon: -1.4701, zoom: 11.2, kind: 'city', aliases: ['s1', 'meadowhall', 'steel city'] },
  { name: 'Rotherham', country: 'United Kingdom', countryCode: 'GB', lat: 53.4326, lon: -1.3635, zoom: 11.5, kind: 'city', aliases: ['s60'] },
  { name: 'Doncaster', country: 'United Kingdom', countryCode: 'GB', lat: 53.5228, lon: -1.1285, zoom: 11.3, kind: 'city', aliases: ['dn1', 'donny'] },
  { name: 'Peak District National Park', country: 'United Kingdom', countryCode: 'GB', lat: 53.35, lon: -1.78, zoom: 9.6, kind: 'landmark', aliases: ['snake pass', 'woodhead pass', 'ladybower'] },

  // ===========================================================================
  // West Yorkshire, North Yorkshire & East Riding Cities / Landmarks
  // ===========================================================================
  { name: 'Wakefield', country: 'United Kingdom', countryCode: 'GB', lat: 53.683, lon: -1.497, zoom: 11.8, kind: 'city', aliases: ['wf1', 'wakefield cathedral'] },
  { name: 'Leeds', country: 'United Kingdom', countryCode: 'GB', lat: 53.8008, lon: -1.5491, zoom: 11.3, kind: 'city', aliases: ['ls1', 'parkinson tower'] },
  { name: 'Bradford', country: 'United Kingdom', countryCode: 'GB', lat: 53.796, lon: -1.7594, zoom: 11.5, kind: 'city', aliases: ['bd1', 'saltaire'] },
  { name: 'Huddersfield', country: 'United Kingdom', countryCode: 'GB', lat: 53.6458, lon: -1.785, zoom: 11.6, kind: 'city', aliases: ['hd1', 'kirklees'] },
  { name: 'Holmfirth', country: 'United Kingdom', countryCode: 'GB', lat: 53.57, lon: -1.7858, zoom: 12.2, kind: 'city', aliases: ['holme valley'] },
  { name: 'Halifax & Calderdale', country: 'United Kingdom', countryCode: 'GB', lat: 53.727, lon: -1.8575, zoom: 11.4, kind: 'city', aliases: ['hx1', 'hebden bridge', 'todmorden', 'rishworth moor'] },
  { name: 'Keighley & Haworth (Worth Valley)', country: 'United Kingdom', countryCode: 'GB', lat: 53.8404, lon: -1.9444, zoom: 11.8, kind: 'landmark', aliases: ['kwvr', 'oakworth', 'bronte'] },
  { name: 'Pontefract & Castleford', country: 'United Kingdom', countryCode: 'GB', lat: 53.6915, lon: -1.3125, zoom: 11.6, kind: 'city', aliases: ['five towns', 'normanton', 'knottingley'] },
  { name: 'Dewsbury & Batley', country: 'United Kingdom', countryCode: 'GB', lat: 53.6915, lon: -1.6305, zoom: 11.8, kind: 'city', aliases: ['wf12', 'mirfield'] },
  { name: 'York', country: 'United Kingdom', countryCode: 'GB', lat: 53.9591, lon: -1.0815, zoom: 11.6, kind: 'city', aliases: ['yo1', 'york minster', 'york roc'] },
  { name: 'Harrogate', country: 'United Kingdom', countryCode: 'GB', lat: 53.9921, lon: -1.5418, zoom: 11.6, kind: 'city', aliases: ['hg1', 'knaresborough'] },
  { name: 'Selby', country: 'United Kingdom', countryCode: 'GB', lat: 53.7815, lon: -1.0703, zoom: 11.6, kind: 'city', aliases: ['riccall'] },
  { name: 'Thirsk & Sutton Bank', country: 'United Kingdom', countryCode: 'GB', lat: 54.2329, lon: -1.3423, zoom: 11.2, kind: 'city', aliases: ['herriot', 'vale of mowbray'] },
  { name: 'Skipton & Grassington', country: 'United Kingdom', countryCode: 'GB', lat: 53.9609, lon: -2.0174, zoom: 11.0, kind: 'city', aliases: ['wharfedale', 'craven'] },
  { name: 'Ripon & Masham', country: 'United Kingdom', countryCode: 'GB', lat: 54.138, lon: -1.524, zoom: 11.2, kind: 'city' },
  { name: 'Northallerton', country: 'United Kingdom', countryCode: 'GB', lat: 54.339, lon: -1.433, zoom: 11.4, kind: 'city' },
  { name: 'Scarborough & Filey', country: 'United Kingdom', countryCode: 'GB', lat: 54.2831, lon: -0.3998, zoom: 11.0, kind: 'city', aliases: ['reighton', 'yorkshire coast'] },
  { name: 'Whitby & Robin Hood’s Bay', country: 'United Kingdom', countryCode: 'GB', lat: 54.4858, lon: -0.6206, zoom: 11.2, kind: 'city', aliases: ['robin hoods bay', 'goathland', 'nymr', 'sleights'] },
  { name: 'Malton & Pickering', country: 'United Kingdom', countryCode: 'GB', lat: 54.195, lon: -0.785, zoom: 10.6, kind: 'city', aliases: ['hole of horcum', 'yorkshire wolds'] },
  { name: 'Yorkshire Dales (Ribblehead & Settle)', country: 'United Kingdom', countryCode: 'GB', lat: 54.18, lon: -2.31, zoom: 10.2, kind: 'landmark', aliases: ['horton-in-ribblesdale', 'wensleydale', 'leyburn', 'three peaks'] },
  { name: 'North York Moors National Park', country: 'United Kingdom', countryCode: 'GB', lat: 54.37, lon: -0.92, zoom: 9.8, kind: 'landmark', aliases: ['blakey ridge', 'bilsdale', 'helmsley'] },
  { name: 'Hull (Kingston upon Hull)', country: 'United Kingdom', countryCode: 'GB', lat: 53.7457, lon: -0.3367, zoom: 11.2, kind: 'city', aliases: ['hu1', 'humber bridge', 'beverley'] },
  { name: 'Bridlington', country: 'United Kingdom', countryCode: 'GB', lat: 54.083, lon: -0.192, zoom: 11.5, kind: 'city', aliases: ['flamborough'] },
  { name: 'Goole', country: 'United Kingdom', countryCode: 'GB', lat: 53.704, lon: -0.872, zoom: 11.6, kind: 'city', aliases: ['ouse bridge'] },

  // ===========================================================================
  // Wider UK Cities & Regions
  // ===========================================================================
  { name: 'London', country: 'United Kingdom', countryCode: 'GB', lat: 51.5074, lon: -0.1278, zoom: 10.8, kind: 'city', aliases: ['westminster', 'abbey road', 'tfl'] },
  { name: 'Manchester', country: 'United Kingdom', countryCode: 'GB', lat: 53.4808, lon: -2.2426, zoom: 10.8, kind: 'city', aliases: ['greater manchester'] },
  { name: 'Newcastle upon Tyne & South Shields', country: 'United Kingdom', countryCode: 'GB', lat: 54.9783, lon: -1.6178, zoom: 10.8, kind: 'city', aliases: ['tyneside', 'gateshead'] },
  { name: 'Durham & North Pennines', country: 'United Kingdom', countryCode: 'GB', lat: 54.7753, lon: -1.5849, zoom: 9.8, kind: 'city', aliases: ['county durham', 'teesdale', 'weardale'] },
  { name: 'Lake District (Windermere)', country: 'United Kingdom', countryCode: 'GB', lat: 54.4125, lon: -2.9522, zoom: 10.2, kind: 'landmark', aliases: ['cumbria', 'ambleside', 'keswick'] },
  { name: 'Nottingham', country: 'United Kingdom', countryCode: 'GB', lat: 52.9548, lon: -1.1581, zoom: 11.2, kind: 'city', aliases: ['east midlands'] },
  { name: 'Severn Valley (Bewdley & Bridgnorth)', country: 'United Kingdom', countryCode: 'GB', lat: 52.4489, lon: -2.3765, zoom: 10.6, kind: 'landmark', aliases: ['shropshire', 'worcestershire', 'west midlands'] },
  { name: 'Oxford', country: 'United Kingdom', countryCode: 'GB', lat: 51.752, lon: -1.2577, zoom: 11.8, kind: 'city', aliases: ['broad street', 'oxfordshire'] },
  { name: 'Cambridge', country: 'United Kingdom', countryCode: 'GB', lat: 52.2053, lon: 0.1218, zoom: 11.4, kind: 'city', aliases: ['east of england'] },
  { name: 'Southampton & The Solent', country: 'United Kingdom', countryCode: 'GB', lat: 50.9097, lon: -1.4044, zoom: 10.8, kind: 'city', aliases: ['hampshire', 'isle of wight', 'cowes', 'ryde'] },
  { name: 'Dover & Strait of Dover', country: 'United Kingdom', countryCode: 'GB', lat: 51.1279, lon: 1.3134, zoom: 11.2, kind: 'city', aliases: ['kent', 'english channel'] },
  { name: 'Jurassic Coast (Lyme Regis & Weymouth)', country: 'United Kingdom', countryCode: 'GB', lat: 50.66, lon: -2.68, zoom: 9.8, kind: 'landmark', aliases: ['dorset', 'west bay', 'bridport'] },
  { name: 'Devon & Cornwall (Dawlish & St Ives)', country: 'United Kingdom', countryCode: 'GB', lat: 50.45, lon: -4.45, zoom: 8.4, kind: 'region', aliases: ['dartmouth', 'polzeath', 'port isaac'] },
  { name: 'Cardiff & South Wales Valleys', country: 'United Kingdom', countryCode: 'GB', lat: 51.56, lon: -3.28, zoom: 10.2, kind: 'city', aliases: ['pontypridd', 'taffs well', 'brecon beacons'] },
  { name: 'Tenby & Skomer Island (Pembrokeshire)', country: 'United Kingdom', countryCode: 'GB', lat: 51.7, lon: -4.95, zoom: 9.8, kind: 'landmark' },
  { name: 'Eryri / Snowdonia (Porthmadog)', country: 'United Kingdom', countryCode: 'GB', lat: 52.9242, lon: -4.1272, zoom: 10.6, kind: 'landmark', aliases: ['ffestiniog', 'north wales'] },
  { name: 'Edinburgh & Forth Bridges', country: 'United Kingdom', countryCode: 'GB', lat: 55.98, lon: -3.38, zoom: 10.5, kind: 'city', aliases: ['linlithgow', 'queensferry'] },
  { name: 'Scottish Highlands (Fort William & Cairngorms)', country: 'United Kingdom', countryCode: 'GB', lat: 56.82, lon: -4.7, zoom: 8.6, kind: 'landmark', aliases: ['ben nevis', 'pitlochry', 'stornoway', 'hebrides'] },
  { name: 'Belfast', country: 'United Kingdom', countryCode: 'GB', lat: 54.5973, lon: -5.9301, zoom: 11.2, kind: 'city', aliases: ['lisburn', 'bangor'] },
  { name: 'Derry / Londonderry & Glenshane Pass', country: 'United Kingdom', countryCode: 'GB', lat: 55.0068, lon: -7.3183, zoom: 10.0, kind: 'city', aliases: ['foyle bridge'] },

  // ===========================================================================
  // Global Countries & Territories
  // ===========================================================================
  { name: 'United States', country: 'United States', countryCode: 'US', lat: 39.5, lon: -98.35, zoom: 3.6, kind: 'country' },
  { name: 'Canada', country: 'Canada', countryCode: 'CA', lat: 52.8, lon: -118.5, zoom: 4.5, kind: 'country' },
  { name: 'Finland', country: 'Finland', countryCode: 'FI', lat: 64.0, lon: 26.0, zoom: 4.7, kind: 'country' },
  { name: 'Norway', country: 'Norway', countryCode: 'NO', lat: 64.5, lon: 13.5, zoom: 4.5, kind: 'country' },
  { name: 'Iceland', country: 'Iceland', countryCode: 'IS', lat: 64.96, lon: -19.02, zoom: 5.8, kind: 'country' },
  { name: 'Estonia', country: 'Estonia', countryCode: 'EE', lat: 59.437, lon: 24.7536, zoom: 8.5, kind: 'country' },
  { name: 'Germany', country: 'Germany', countryCode: 'DE', lat: 51.16, lon: 10.45, zoom: 5.4, kind: 'country' },
  { name: 'Italy', country: 'Italy', countryCode: 'IT', lat: 44.5, lon: 11.4, zoom: 5.6, kind: 'country' },
  { name: 'Romania', country: 'Romania', countryCode: 'RO', lat: 45.6427, lon: 25.5887, zoom: 7.2, kind: 'country' },
  { name: 'Azerbaijan', country: 'Azerbaijan', countryCode: 'AZ', lat: 40.37, lon: 49.84, zoom: 8.5, kind: 'country' },
  { name: 'Israel', country: 'Israel', countryCode: 'IL', lat: 31.7767, lon: 35.2345, zoom: 9.0, kind: 'country' },
  { name: 'Japan', country: 'Japan', countryCode: 'JP', lat: 36.2, lon: 138.2, zoom: 5.2, kind: 'country' },
  { name: 'Hong Kong', country: 'Hong Kong', countryCode: 'HK', lat: 22.3193, lon: 114.1694, zoom: 10.4, kind: 'country' },
  { name: 'Singapore', country: 'Singapore', countryCode: 'SG', lat: 1.3521, lon: 103.8198, zoom: 10.6, kind: 'country' },
  { name: 'Taiwan', country: 'Taiwan', countryCode: 'TW', lat: 24.5, lon: 121.0, zoom: 7.5, kind: 'country' },
  { name: 'Thailand', country: 'Thailand', countryCode: 'TH', lat: 14.5, lon: 100.8, zoom: 5.6, kind: 'country' },
  { name: 'Indonesia', country: 'Indonesia', countryCode: 'ID', lat: -7.2, lon: 110.4, zoom: 5.4, kind: 'country' },
  { name: 'Australia', country: 'Australia', countryCode: 'AU', lat: -30.5, lon: 150.5, zoom: 4.5, kind: 'country' },
  { name: 'New Zealand', country: 'New Zealand', countryCode: 'NZ', lat: -41.2, lon: 174.0, zoom: 5.1, kind: 'country' },
  { name: 'Chile', country: 'Chile', countryCode: 'CL', lat: -24.6272, lon: -70.4044, zoom: 6.2, kind: 'country' },
  { name: 'Colombia', country: 'Colombia', countryCode: 'CO', lat: 6.25, lon: -75.58, zoom: 9.5, kind: 'country' },
  { name: 'Brazil', country: 'Brazil', countryCode: 'BR', lat: -22.9652, lon: -43.1731, zoom: 9.5, kind: 'country' },
  { name: 'Argentina', country: 'Argentina', countryCode: 'AR', lat: -41.1335, lon: -71.3103, zoom: 9.2, kind: 'country' },
  { name: 'Namibia', country: 'Namibia', countryCode: 'NA', lat: -21.7, lon: 15.8, zoom: 5.8, kind: 'country' },
  { name: 'Kenya', country: 'Kenya', countryCode: 'KE', lat: -2.6584, lon: 37.8235, zoom: 7.5, kind: 'country' },
  { name: 'South Africa', country: 'South Africa', countryCode: 'ZA', lat: -26.5, lon: 29.5, zoom: 5.2, kind: 'country' },
  { name: 'Antarctica', country: 'Antarctica', countryCode: 'AQ', lat: -89.99, lon: -24.8, zoom: 3.5, kind: 'country' },
  { name: 'Puerto Rico', country: 'Puerto Rico', countryCode: 'PR', lat: 18.25, lon: -66.45, zoom: 8.5, kind: 'country' },
  { name: 'Guam', country: 'Guam', countryCode: 'GU', lat: 13.48, lon: 144.73, zoom: 9.8, kind: 'country' },

  // ===========================================================================
  // Major Global Cities & Iconic Landmarks
  // ===========================================================================
  { name: 'Tallinn', country: 'Estonia', countryCode: 'EE', lat: 59.437, lon: 24.7536, zoom: 11.6, kind: 'city' },
  { name: 'Helsinki', country: 'Finland', countryCode: 'FI', lat: 60.1699, lon: 24.9384, zoom: 9.8, kind: 'city' },
  { name: 'Rovaniemi (Lapland)', country: 'Finland', countryCode: 'FI', lat: 66.5039, lon: 25.7294, zoom: 9.2, kind: 'city' },
  { name: 'Oslo', country: 'Norway', countryCode: 'NO', lat: 59.9139, lon: 10.7522, zoom: 9.8, kind: 'city' },
  { name: 'Tromsø (Arctic)', country: 'Norway', countryCode: 'NO', lat: 69.6492, lon: 18.9553, zoom: 10.8, kind: 'city' },
  { name: 'Nordkapp (North Cape)', country: 'Norway', countryCode: 'NO', lat: 71.1568, lon: 25.7792, zoom: 10.5, kind: 'landmark' },
  { name: 'Atlantic Ocean Road (Atlanterhavsvegen)', country: 'Norway', countryCode: 'NO', lat: 63.0152, lon: 7.3399, zoom: 11.5, kind: 'landmark' },
  { name: 'Reykjavik', country: 'Iceland', countryCode: 'IS', lat: 64.1466, lon: -21.9426, zoom: 9.8, kind: 'city' },
  { name: 'Brașov (Transylvania)', country: 'Romania', countryCode: 'RO', lat: 45.6427, lon: 25.5887, zoom: 11.8, kind: 'city' },
  { name: 'Brenner Pass & South Tyrol Dolomites', country: 'Italy', countryCode: 'IT', lat: 46.75, lon: 11.5, zoom: 9.2, kind: 'landmark' },
  { name: 'Frankfurt & Offenbach', country: 'Germany', countryCode: 'DE', lat: 50.1109, lon: 8.6821, zoom: 9.8, kind: 'city' },
  { name: 'Hamburg', country: 'Germany', countryCode: 'DE', lat: 53.5511, lon: 9.9937, zoom: 10.5, kind: 'city' },
  { name: 'Baku', country: 'Azerbaijan', countryCode: 'AZ', lat: 40.3652, lon: 49.8342, zoom: 12.0, kind: 'city' },
  { name: 'Jerusalem', country: 'Israel', countryCode: 'IL', lat: 31.7767, lon: 35.2345, zoom: 12.2, kind: 'city' },
  { name: 'Tokyo', country: 'Japan', countryCode: 'JP', lat: 35.6762, lon: 139.6503, zoom: 9.2, kind: 'city' },
  { name: 'Kyoto', country: 'Japan', countryCode: 'JP', lat: 35.0116, lon: 135.7681, zoom: 11.4, kind: 'city' },
  { name: 'Osaka & Kobe', country: 'Japan', countryCode: 'JP', lat: 34.6937, lon: 135.4, zoom: 10.2, kind: 'city' },
  { name: 'Sapporo & Hokkaido', country: 'Japan', countryCode: 'JP', lat: 43.0618, lon: 141.3545, zoom: 8.0, kind: 'city' },
  { name: 'Keelung Harbor', country: 'Taiwan', countryCode: 'TW', lat: 25.1276, lon: 121.7392, zoom: 12.0, kind: 'city' },
  { name: 'Taichung & Gaomei Wetlands', country: 'Taiwan', countryCode: 'TW', lat: 24.23, lon: 120.56, zoom: 10.6, kind: 'landmark' },
  { name: 'Bangkok', country: 'Thailand', countryCode: 'TH', lat: 13.7563, lon: 100.5018, zoom: 9.8, kind: 'city' },
  { name: 'Yogyakarta & Bali', country: 'Indonesia', countryCode: 'ID', lat: -8.2, lon: 112.5, zoom: 7.2, kind: 'city' },
  { name: 'Sydney', country: 'Australia', countryCode: 'AU', lat: -33.8688, lon: 151.2093, zoom: 10.4, kind: 'city' },
  { name: 'Brisbane & Gold Coast', country: 'Australia', countryCode: 'AU', lat: -27.4705, lon: 153.026, zoom: 9.6, kind: 'city' },
  { name: 'Auckland', country: 'New Zealand', countryCode: 'NZ', lat: -36.8485, lon: 174.7633, zoom: 10.5, kind: 'city' },
  { name: 'Queenstown & Southern Alps', country: 'New Zealand', countryCode: 'NZ', lat: -45.0312, lon: 168.6626, zoom: 9.5, kind: 'landmark' },
  { name: 'Calgary', country: 'Canada', countryCode: 'CA', lat: 51.0447, lon: -114.0719, zoom: 10.8, kind: 'city' },
  { name: 'Vancouver', country: 'Canada', countryCode: 'CA', lat: 49.2827, lon: -123.1207, zoom: 10.0, kind: 'city' },
  { name: 'New York City', country: 'United States', countryCode: 'US', lat: 40.7128, lon: -74.006, zoom: 10.8, kind: 'city' },
  { name: 'San Francisco', country: 'United States', countryCode: 'US', lat: 37.7749, lon: -122.4194, zoom: 10.2, kind: 'city' },
  { name: 'Los Angeles', country: 'United States', countryCode: 'US', lat: 34.0522, lon: -118.2437, zoom: 9.8, kind: 'city' },
  { name: 'Seattle', country: 'United States', countryCode: 'US', lat: 47.6062, lon: -122.3321, zoom: 10.4, kind: 'city' },
  { name: 'Honolulu', country: 'United States', countryCode: 'US', lat: 21.3069, lon: -157.8583, zoom: 10.5, kind: 'city' },
  { name: 'Utqiaġvik / Barrow (Arctic 71.3°N)', country: 'United States', countryCode: 'US', lat: 71.323, lon: -156.6114, zoom: 10.5, kind: 'landmark' },
  { name: 'Yellowstone National Park', country: 'United States', countryCode: 'US', lat: 44.7976, lon: -110.4344, zoom: 9.5, kind: 'landmark' },
  { name: 'Grand Canyon', country: 'United States', countryCode: 'US', lat: 36.066, lon: -112.1174, zoom: 10.8, kind: 'landmark' },
  { name: 'Kīlauea Volcano', country: 'United States', countryCode: 'US', lat: 19.4055, lon: -155.2814, zoom: 11.4, kind: 'landmark' },
  { name: 'Mount St. Helens', country: 'United States', countryCode: 'US', lat: 46.2752, lon: -122.2176, zoom: 11.2, kind: 'landmark' },
  { name: 'Medellín', country: 'Colombia', countryCode: 'CO', lat: 6.2476, lon: -75.5658, zoom: 11.5, kind: 'city' },
  { name: 'Rio de Janeiro (Copacabana)', country: 'Brazil', countryCode: 'BR', lat: -22.9652, lon: -43.1731, zoom: 12.0, kind: 'city' },
  { name: 'San Carlos de Bariloche (Patagonia)', country: 'Argentina', countryCode: 'AR', lat: -41.1335, lon: -71.3103, zoom: 11.2, kind: 'city' },
  { name: 'Paranal & ALMA Observatories (Atacama)', country: 'Chile', countryCode: 'CL', lat: -24.6272, lon: -70.4042, zoom: 10.5, kind: 'landmark' },
  { name: 'Namib Desert Waterhole', country: 'Namibia', countryCode: 'NA', lat: -24.1225, lon: 15.9089, zoom: 10.5, kind: 'landmark' },
  { name: 'Chyulu Hills & Kilimanjaro View', country: 'Kenya', countryCode: 'KE', lat: -2.6584, lon: 37.8235, zoom: 10.5, kind: 'landmark' },
  { name: 'Tembe & Greater Kruger Reserves', country: 'South Africa', countryCode: 'ZA', lat: -25.6, lon: 31.6, zoom: 7.8, kind: 'landmark' },
  { name: 'Amundsen–Scott South Pole Station', country: 'Antarctica', countryCode: 'AQ', lat: -89.9975, lon: -24.8, zoom: 4.5, kind: 'landmark' },
];

export function searchGazetteer(query: string, limit = 6): GazetteerPlace[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return GAZETTEER_PLACES.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.country.toLowerCase().includes(q) ||
      p.countryCode.toLowerCase() === q ||
      (p.aliases && p.aliases.some((a) => a.toLowerCase().includes(q)))
  )
    .sort((a, b) => {
      const aExact = a.name.toLowerCase() === q || a.aliases?.some((x) => x === q) ? 0 : 1;
      const bExact = b.name.toLowerCase() === q || b.aliases?.some((x) => x === q) ? 0 : 1;
      if (aExact !== bExact) return aExact - bExact;
      const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
      const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
      return aStarts - bStarts || a.name.length - b.name.length;
    })
    .slice(0, limit);
}
