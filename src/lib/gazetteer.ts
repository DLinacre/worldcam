export interface GazetteerPlace {
  name: string;
  country: string;
  countryCode: string;
  lat: number;
  lon: number;
  zoom: number;
  kind: 'country' | 'city' | 'landmark';
}

/**
 * Built-in keyless gazetteer for instant offline & online 3D Globe Fly-To navigation.
 * Includes supported countries across all 7 continents, major global cities, and featured scientific/scenic landmarks.
 */
export const GAZETTEER_PLACES: GazetteerPlace[] = [
  // Countries & Territories
  { name: 'United Kingdom', country: 'United Kingdom', countryCode: 'GB', lat: 54.0, lon: -2.0, zoom: 5.2, kind: 'country' },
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

  // Major Cities & Iconic Landmarks
  { name: 'London', country: 'United Kingdom', countryCode: 'GB', lat: 51.5074, lon: -0.1278, zoom: 10.8, kind: 'city' },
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
      p.countryCode.toLowerCase() === q
  )
    .sort((a, b) => {
      const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
      const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
      return aStarts - bStarts || a.name.length - b.name.length;
    })
    .slice(0, limit);
}
