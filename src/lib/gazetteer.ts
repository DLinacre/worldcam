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
 * Includes supported countries, major global cities, and featured scientific/scenic landmarks.
 */
export const GAZETTEER_PLACES: GazetteerPlace[] = [
  // Countries & Territories
  { name: 'United Kingdom', country: 'United Kingdom', countryCode: 'GB', lat: 54.0, lon: -2.0, zoom: 5.2, kind: 'country' },
  { name: 'United States', country: 'United States', countryCode: 'US', lat: 39.5, lon: -98.35, zoom: 3.6, kind: 'country' },
  { name: 'Canada', country: 'Canada', countryCode: 'CA', lat: 53.7, lon: -122.5, zoom: 4.5, kind: 'country' },
  { name: 'Finland', country: 'Finland', countryCode: 'FI', lat: 64.0, lon: 26.0, zoom: 4.7, kind: 'country' },
  { name: 'Norway', country: 'Norway', countryCode: 'NO', lat: 61.5, lon: 8.5, zoom: 4.8, kind: 'country' },
  { name: 'Iceland', country: 'Iceland', countryCode: 'IS', lat: 64.96, lon: -19.02, zoom: 5.8, kind: 'country' },
  { name: 'Germany', country: 'Germany', countryCode: 'DE', lat: 51.16, lon: 10.45, zoom: 5.4, kind: 'country' },
  { name: 'Italy', country: 'Italy', countryCode: 'IT', lat: 38.1, lon: 15.0, zoom: 6.2, kind: 'country' },
  { name: 'Japan', country: 'Japan', countryCode: 'JP', lat: 35.1, lon: 135.7, zoom: 6.0, kind: 'country' },
  { name: 'Hong Kong', country: 'Hong Kong', countryCode: 'HK', lat: 22.3193, lon: 114.1694, zoom: 10.4, kind: 'country' },
  { name: 'Singapore', country: 'Singapore', countryCode: 'SG', lat: 1.3521, lon: 103.8198, zoom: 10.6, kind: 'country' },
  { name: 'Taiwan', country: 'Taiwan', countryCode: 'TW', lat: 25.1276, lon: 121.7392, zoom: 10.2, kind: 'country' },
  { name: 'Thailand', country: 'Thailand', countryCode: 'TH', lat: 14.5, lon: 100.8, zoom: 5.6, kind: 'country' },
  { name: 'Indonesia', country: 'Indonesia', countryCode: 'ID', lat: -6.8, lon: 110.4, zoom: 5.2, kind: 'country' },
  { name: 'Australia', country: 'Australia', countryCode: 'AU', lat: -30.5, lon: 150.5, zoom: 4.5, kind: 'country' },
  { name: 'New Zealand', country: 'New Zealand', countryCode: 'NZ', lat: -41.2, lon: 174.0, zoom: 5.1, kind: 'country' },
  { name: 'Chile', country: 'Chile', countryCode: 'CL', lat: -24.6272, lon: -70.4044, zoom: 6.5, kind: 'country' },
  { name: 'South Africa', country: 'South Africa', countryCode: 'ZA', lat: -28.5, lon: 25.0, zoom: 4.8, kind: 'country' },
  { name: 'Antarctica', country: 'Antarctica', countryCode: 'AQ', lat: -89.98, lon: -24.8, zoom: 3.5, kind: 'country' },
  { name: 'Puerto Rico', country: 'Puerto Rico', countryCode: 'PR', lat: 18.45, lon: -66.15, zoom: 8.5, kind: 'country' },
  { name: 'Guam', country: 'Guam', countryCode: 'GU', lat: 13.48, lon: 144.73, zoom: 9.8, kind: 'country' },

  // Major Cities & Iconic Landmarks
  { name: 'London', country: 'United Kingdom', countryCode: 'GB', lat: 51.5074, lon: -0.1278, zoom: 10.8, kind: 'city' },
  { name: 'New York City', country: 'United States', countryCode: 'US', lat: 40.7128, lon: -74.006, zoom: 10.8, kind: 'city' },
  { name: 'San Francisco', country: 'United States', countryCode: 'US', lat: 37.7749, lon: -122.4194, zoom: 10.2, kind: 'city' },
  { name: 'Los Angeles', country: 'United States', countryCode: 'US', lat: 34.0522, lon: -118.2437, zoom: 9.8, kind: 'city' },
  { name: 'Seattle', country: 'United States', countryCode: 'US', lat: 47.6062, lon: -122.3321, zoom: 10.4, kind: 'city' },
  { name: 'Washington, D.C.', country: 'United States', countryCode: 'US', lat: 38.8895, lon: -77.0353, zoom: 11.0, kind: 'city' },
  { name: 'Honolulu', country: 'United States', countryCode: 'US', lat: 21.3069, lon: -157.8583, zoom: 10.5, kind: 'city' },
  { name: 'Vancouver', country: 'Canada', countryCode: 'CA', lat: 49.2827, lon: -123.1207, zoom: 10.0, kind: 'city' },
  { name: 'Helsinki', country: 'Finland', countryCode: 'FI', lat: 60.1699, lon: 24.9384, zoom: 9.8, kind: 'city' },
  { name: 'Rovaniemi (Arctic Circle)', country: 'Finland', countryCode: 'FI', lat: 66.5039, lon: 25.7294, zoom: 9.2, kind: 'city' },
  { name: 'Oslo', country: 'Norway', countryCode: 'NO', lat: 59.9139, lon: 10.7522, zoom: 9.5, kind: 'city' },
  { name: 'Bergen', country: 'Norway', countryCode: 'NO', lat: 60.3913, lon: 5.3221, zoom: 9.5, kind: 'city' },
  { name: 'Reykjavik', country: 'Iceland', countryCode: 'IS', lat: 64.1466, lon: -21.9426, zoom: 9.8, kind: 'city' },
  { name: 'Frankfurt & Offenbach', country: 'Germany', countryCode: 'DE', lat: 50.1109, lon: 8.6821, zoom: 9.8, kind: 'city' },
  { name: 'Hamburg', country: 'Germany', countryCode: 'DE', lat: 53.5511, lon: 9.9937, zoom: 10.2, kind: 'city' },
  { name: 'Zugspitze Alps', country: 'Germany', countryCode: 'DE', lat: 47.421, lon: 10.9848, zoom: 11.0, kind: 'landmark' },
  { name: 'Kyoto', country: 'Japan', countryCode: 'JP', lat: 35.0116, lon: 135.7681, zoom: 11.2, kind: 'city' },
  { name: 'Osaka', country: 'Japan', countryCode: 'JP', lat: 34.6937, lon: 135.5023, zoom: 10.2, kind: 'city' },
  { name: 'Kobe', country: 'Japan', countryCode: 'JP', lat: 34.6901, lon: 135.1955, zoom: 10.4, kind: 'city' },
  { name: 'Tokyo', country: 'Japan', countryCode: 'JP', lat: 35.6762, lon: 139.6503, zoom: 8.5, kind: 'city' },
  { name: 'Keelung Harbor', country: 'Taiwan', countryCode: 'TW', lat: 25.1276, lon: 121.7392, zoom: 12.0, kind: 'city' },
  { name: 'Bangkok', country: 'Thailand', countryCode: 'TH', lat: 13.7563, lon: 100.5018, zoom: 9.5, kind: 'city' },
  { name: 'Yogyakarta', country: 'Indonesia', countryCode: 'ID', lat: -7.7956, lon: 110.3695, zoom: 11.4, kind: 'city' },
  { name: 'Sydney', country: 'Australia', countryCode: 'AU', lat: -33.8688, lon: 151.2093, zoom: 10.4, kind: 'city' },
  { name: 'Brisbane & Gold Coast', country: 'Australia', countryCode: 'AU', lat: -27.4705, lon: 153.026, zoom: 9.6, kind: 'city' },
  { name: 'Auckland', country: 'New Zealand', countryCode: 'NZ', lat: -36.8485, lon: 174.7633, zoom: 10.5, kind: 'city' },
  { name: 'Wellington', country: 'New Zealand', countryCode: 'NZ', lat: -41.2866, lon: 174.7756, zoom: 10.5, kind: 'city' },
  { name: 'Christchurch', country: 'New Zealand', countryCode: 'NZ', lat: -43.5321, lon: 172.6362, zoom: 10.5, kind: 'city' },
  { name: 'Paranal Observatory (Atacama)', country: 'Chile', countryCode: 'CL', lat: -24.6272, lon: -70.4044, zoom: 11.5, kind: 'landmark' },
  { name: 'South Pole Station', country: 'Antarctica', countryCode: 'AQ', lat: -89.98, lon: -24.8, zoom: 4.5, kind: 'landmark' },
  { name: 'Yellowstone Old Faithful', country: 'United States', countryCode: 'US', lat: 44.4605, lon: -110.8281, zoom: 11.5, kind: 'landmark' },
  { name: 'Grand Canyon', country: 'United States', countryCode: 'US', lat: 36.066, lon: -112.1177, zoom: 10.8, kind: 'landmark' },
  { name: 'Yosemite Valley', country: 'United States', countryCode: 'US', lat: 37.7133, lon: -119.7061, zoom: 10.8, kind: 'landmark' },
  { name: 'Kīlauea Volcano', country: 'United States', countryCode: 'US', lat: 19.412, lon: -155.291, zoom: 11.0, kind: 'landmark' },
  { name: 'Mount Etna', country: 'Italy', countryCode: 'IT', lat: 37.7194, lon: 15.0036, zoom: 10.4, kind: 'landmark' },
  { name: 'Cape Town & Boulders', country: 'South Africa', countryCode: 'ZA', lat: -34.1972, lon: 18.4513, zoom: 10.2, kind: 'landmark' },
  { name: 'Kruger National Park', country: 'South Africa', countryCode: 'ZA', lat: -24.3958, lon: 31.7778, zoom: 8.2, kind: 'landmark' },
  { name: 'Paris', country: 'France', countryCode: 'FR', lat: 48.8566, lon: 2.3522, zoom: 6.5, kind: 'city' },
  { name: 'Berlin', country: 'Germany', countryCode: 'DE', lat: 52.52, lon: 13.405, zoom: 8.5, kind: 'city' },
  { name: 'Madrid', country: 'Spain', countryCode: 'ES', lat: 40.4168, lon: -3.7038, zoom: 6.0, kind: 'city' },
  { name: 'Cairo', country: 'Egypt', countryCode: 'EG', lat: 30.0444, lon: 31.2357, zoom: 5.5, kind: 'city' },
  { name: 'São Paulo', country: 'Brazil', countryCode: 'BR', lat: -23.5505, lon: -46.6333, zoom: 5.5, kind: 'city' },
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
