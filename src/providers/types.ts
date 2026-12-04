import type { CameraProvider, CameraRecord } from '@/lib/types';

export interface CameraProviderAdapter {
  provider: CameraProvider;
  /**
   * Fetches and normalizes live camera records directly from the upstream open-data endpoint.
   * Never requires paid keys, user registration, or stream proxying.
   */
  fetchCameras: (signal?: AbortSignal) => Promise<CameraRecord[]>;
}
