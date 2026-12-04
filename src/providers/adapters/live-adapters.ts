import type { CameraProviderAdapter } from '../types';
import { PROVIDERS_BY_ID, VERIFIED_TIMESTAMP } from '../registry';
import type { CameraRecord } from '@/lib/types';

function mustGetProvider(id: string) {
  const provider = PROVIDERS_BY_ID.get(id);
  if (!provider) throw new Error(`Provider not found in registry: ${id}`);
  return provider;
}

/**
 * Modular adapter for Singapore LTA real-time traffic cameras (data.gov.sg).
 * Keyless open API returning timestamped 1920x1080 snapshots updated ~every 60s.
 */
export const singaporeLtaAdapter: CameraProviderAdapter = {
  provider: mustGetProvider('lta-sg'),
  async fetchCameras(signal?: AbortSignal): Promise<CameraRecord[]> {
    const res = await fetch('https://api.data.gov.sg/v1/transport/traffic-images', {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`Singapore LTA API HTTP ${res.status}`);
    }
    const data = await res.json();
    const cameras = data?.items?.[0]?.cameras ?? [];
    return cameras.map((cam: {
      camera_id: string;
      image: string;
      timestamp?: string;
      location?: { latitude: number; longitude: number };
    }) => ({
      id: `sg-lta-${cam.camera_id}`,
      name: `Singapore Expressway Camera #${cam.camera_id}`,
      country: 'Singapore',
      countryCode: 'SG',
      city: 'Singapore',
      lat: Number(cam.location?.latitude ?? 1.3521),
      lon: Number(cam.location?.longitude ?? 103.8198),
      category: 'traffic',
      providerId: 'lta-sg',
      sourceUrl: 'https://datamall.lta.gov.sg/',
      playbackUrl: cam.image || null,
      playbackType: 'image',
      refreshSeconds: 60,
      dynamicResolver: 'singapore-lta',
      dynamicKey: String(cam.camera_id),
      status: 'dynamic',
      verifiedAt: cam.timestamp || VERIFIED_TIMESTAMP,
    }));
  },
};

/**
 * Modular adapter for Fintraffic Digitraffic Finland road weather cameras (CC BY 4.0).
 */
export const digitrafficFinlandAdapter: CameraProviderAdapter = {
  provider: mustGetProvider('digitraffic-fi'),
  async fetchCameras(signal?: AbortSignal): Promise<CameraRecord[]> {
    const res = await fetch('https://tie.digitraffic.fi/api/weathercam/v1/stations', {
      signal,
      headers: {
        Accept: 'application/json',
        'Digitraffic-User': 'WorldCamOpenSource/1.0',
      },
    });
    if (!res.ok) {
      throw new Error(`Digitraffic API HTTP ${res.status}`);
    }
    const geojson = await res.json();
    const out: CameraRecord[] = [];
    for (const feature of geojson.features ?? []) {
      const coords = feature?.geometry?.coordinates;
      const presets = feature?.properties?.presets ?? [];
      if (!Array.isArray(coords) || coords.length < 2 || presets.length === 0) continue;
      const preset = presets[0];
      if (!preset?.id) continue;
      out.push({
        id: `fi-${preset.id}`,
        name: feature.properties?.name || preset.presentationName || `Station ${preset.id}`,
        country: 'Finland',
        countryCode: 'FI',
        city: 'Finland',
        lat: Number(coords[1]),
        lon: Number(coords[0]),
        category: 'weather',
        providerId: 'digitraffic-fi',
        sourceUrl: `https://liikennetilanne.fintraffic.fi/kelikamerat/?cameraId=${feature.id}`,
        playbackUrl: `https://weathercam.digitraffic.fi/${preset.id}.jpg`,
        playbackType: 'image',
        refreshSeconds: 600,
        status: 'verified',
        verifiedAt: VERIFIED_TIMESTAMP,
      });
    }
    return out;
  },
};

/**
 * Modular adapter for Transport for London (TfL) JamCams (OGL v2.0).
 */
export const tflJamCamsAdapter: CameraProviderAdapter = {
  provider: mustGetProvider('tfl-jamcams'),
  async fetchCameras(signal?: AbortSignal): Promise<CameraRecord[]> {
    const res = await fetch('https://api.tfl.gov.uk/Place/Type/JamCam', {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`TfL JamCam API HTTP ${res.status}`);
    }
    const places = await res.json();
    const out: CameraRecord[] = [];
    for (const p of places ?? []) {
      const props = new Map<string, string>(
        (p.additionalProperties ?? []).map((ap: { key: string; value: string }) => [ap.key, ap.value])
      );
      if (props.get('available') === 'false') continue;
      const videoUrl = props.get('videoUrl') || null;
      const imageUrl = props.get('imageUrl') || null;
      if (!videoUrl && !imageUrl) continue;
      out.push({
        id: `gb-tfl-${String(p.id).replace('JamCams_', '')}`,
        name: p.commonName || p.id,
        country: 'United Kingdom',
        countryCode: 'GB',
        city: 'London',
        lat: Number(p.lat),
        lon: Number(p.lon),
        category: 'traffic',
        providerId: 'tfl-jamcams',
        sourceUrl: 'https://tfl.gov.uk/traffic/status/',
        playbackUrl: videoUrl || imageUrl,
        playbackType: videoUrl ? 'mp4' : 'image',
        fallbackUrl: imageUrl,
        refreshSeconds: 300,
        status: 'verified',
        verifiedAt: VERIFIED_TIMESTAMP,
      });
    }
    return out;
  },
};

export const LIVE_PROVIDER_ADAPTERS: CameraProviderAdapter[] = [
  singaporeLtaAdapter,
  digitrafficFinlandAdapter,
  tflJamCamsAdapter,
];
