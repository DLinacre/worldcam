import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CameraViewerModal } from '@/components/CameraViewerModal';
import type { CameraProvider, CameraRecord } from '@/lib/types';

const MOCK_PROVIDER: CameraProvider = {
  id: 'eso-cl',
  name: 'European Southern Observatory (ESO)',
  operator: 'European Southern Observatory',
  country: 'Chile',
  countryCode: 'CL',
  website: 'https://www.eso.org/public/outreach/webcams/',
  termsUrl: 'https://www.eso.org/public/outreach/copyright/',
  license: 'CC BY 4.0',
  attribution: 'Credit: ESO',
  embedPermitted: true,
  playbackTypes: ['image'],
  requiresApiKey: false,
  requiresRegistration: false,
  corsNote: 'Permitted under CC BY 4.0',
  verificationMethod: 'Live test',
  lastVerifiedAt: '2026-12-04T10:00:00Z',
};

const BASE_CAMERA: CameraRecord = {
  id: 'cl-eso-paranal-pano',
  name: 'ESO Paranal Observatory VLT Panorama',
  country: 'Chile',
  countryCode: 'CL',
  city: 'Cerro Paranal, Atacama',
  lat: -24.6272,
  lon: -70.4044,
  category: 'observatory',
  providerId: 'eso-cl',
  sourceUrl: 'https://www.eso.org/public/outreach/webcams/',
  playbackUrl: 'https://www.eso.org/public/archives/static/pano/pano_PV_960x.jpg',
  playbackType: 'image',
  refreshSeconds: 600,
  status: 'verified',
  verifiedAt: '2026-12-04T10:00:00Z',
};

describe('CameraViewerModal States & Accessibility', () => {
  it('never pretends live feeds work when offline', () => {
    render(
      <CameraViewerModal
        camera={BASE_CAMERA}
        provider={MOCK_PROVIDER}
        isOnline={false}
        isFavourite={false}
        hasPrev={false}
        hasNext={false}
        onClose={() => {}}
        onPrev={() => {}}
        onNext={() => {}}
        onToggleFavourite={() => {}}
        onFlyToCamera={() => {}}
      />
    );

    expect(screen.getByTestId('viewer-offline-state')).toBeInTheDocument();
    expect(screen.getByText(/You Are Currently Offline/i)).toBeInTheDocument();
  });

  it('honestly reports cameras marked unavailable by their operator', () => {
    const unavailableCam: CameraRecord = {
      ...BASE_CAMERA,
      id: 'cl-eso-elt',
      status: 'unavailable',
      playbackUrl: null,
      playbackType: 'external',
      note: 'Reported non-operational by ESO since 12 August 2026.',
    };

    render(
      <CameraViewerModal
        camera={unavailableCam}
        provider={MOCK_PROVIDER}
        isOnline={true}
        isFavourite={false}
        hasPrev={false}
        hasNext={false}
        onClose={() => {}}
        onPrev={() => {}}
        onNext={() => {}}
        onToggleFavourite={() => {}}
        onFlyToCamera={() => {}}
      />
    );

    expect(screen.getByTestId('viewer-unavailable-state')).toBeInTheDocument();
    expect(screen.getByText(/Reported Non-Operational by Camera Operator/i)).toBeInTheDocument();
  });

  it('displays official source link card when direct embedding is restricted', () => {
    const externalCam: CameraRecord = {
      ...BASE_CAMERA,
      id: 'it-ingv-etna',
      playbackType: 'external',
      status: 'external_only',
      playbackUrl: 'https://www.ct.ingv.it/sezioniesterne/StreamingEtna.php',
    };

    render(
      <CameraViewerModal
        camera={externalCam}
        provider={{ ...MOCK_PROVIDER, embedPermitted: false }}
        isOnline={true}
        isFavourite={false}
        hasPrev={false}
        hasNext={false}
        onClose={() => {}}
        onPrev={() => {}}
        onNext={() => {}}
        onToggleFavourite={() => {}}
        onFlyToCamera={() => {}}
      />
    );

    expect(screen.getByTestId('viewer-external-state')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open Official Live Camera Page/i })).toHaveAttribute(
      'href',
      'https://www.ct.ingv.it/sezioniesterne/StreamingEtna.php'
    );
  });

  it('renders camera attribution, licence, and supports keyboard navigation', () => {
    const onNext = vi.fn();
    const onClose = vi.fn();
    const onFav = vi.fn();

    render(
      <CameraViewerModal
        camera={BASE_CAMERA}
        provider={MOCK_PROVIDER}
        isOnline={true}
        isFavourite={false}
        hasPrev={true}
        hasNext={true}
        onClose={onClose}
        onPrev={() => {}}
        onNext={onNext}
        onToggleFavourite={onFav}
        onFlyToCamera={() => {}}
      />
    );

    expect(screen.getByText('Credit: ESO')).toBeInTheDocument();
    expect(screen.getByText('CC BY 4.0')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(onNext).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'f' });
    expect(onFav).toHaveBeenCalledWith('cl-eso-paranal-pano');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
