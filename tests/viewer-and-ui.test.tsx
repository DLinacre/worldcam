import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CameraViewerModal } from '@/components/CameraViewerModal';
import { SidebarExplorer } from '@/components/SidebarExplorer';
import { DEFAULT_FILTERS } from '@/lib/catalog';
import type { CameraProvider, CameraRecord, CoverageSummary } from '@/lib/types';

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

const WAKEFIELD_CAMERA: CameraRecord = {
  id: 'gb-yorkshire-wakefield-spire',
  name: 'Wakefield Cathedral Peregrine Spire Cam',
  country: 'United Kingdom',
  countryCode: 'GB',
  ukNation: 'England',
  ukRegion: 'Yorkshire and the Humber',
  ukSubRegion: 'West Yorkshire',
  city: 'Wakefield',
  lat: 53.683,
  lon: -1.4966,
  category: 'wildlife',
  providerId: 'yorkshire-live-uk',
  sourceUrl: 'https://www.youtube.com/watch?v=y2wUAK1yvQE',
  playbackUrl: 'https://www.youtube-nocookie.com/embed/y2wUAK1yvQE',
  playbackType: 'embed',
  status: 'verified',
  verifiedAt: '2026-12-04T10:00:00Z',
};

const TFL_CLIP_CAMERA: CameraRecord = {
  id: 'gb-tfl-00001',
  name: 'Westminster Bridge JamCam',
  country: 'United Kingdom',
  countryCode: 'GB',
  ukNation: 'England',
  ukRegion: 'London',
  city: 'London',
  lat: 51.5007,
  lon: -0.1246,
  category: 'traffic',
  providerId: 'tfl-jamcams',
  sourceUrl: 'https://tfl.gov.uk/traffic/status/',
  playbackUrl: 'https://s3-eu-west-1.amazonaws.com/jamcams.tfl.gov.uk/00001.mp4',
  playbackType: 'mp4',
  refreshSeconds: 300,
  status: 'verified',
  verifiedAt: '2026-12-04T10:00:00Z',
};

const MOCK_SUMMARY: CoverageSummary = {
  totalRegisteredCameras: 2,
  totalInPagePlayable: 2,
  verifiedPlayableFeeds: 2,
  dynamicLiveFeeds: 0,
  liveVideoCameras: 1,
  refreshingClipCameras: 1,
  periodicSnapshotCameras: 0,
  staticSnapshotCameras: 0,
  dynamicSnapshotCameras: 0,
  externalLinkOnlyCameras: 0,
  knownUnavailableCameras: 0,
  supportedCountriesCount: 1,
  supportedContinentsCount: 1,
  verifiedProvidersCount: 1,
  continents: [{ continent: 'Europe', count: 2, playableCount: 2 }],
  countries: [
    {
      code: 'GB',
      name: 'United Kingdom',
      count: 2,
      playableCount: 2,
      liveVideoCount: 1,
      refreshingClipCount: 1,
      snapshotCount: 0,
    },
  ],
  categoryCounts: {
    traffic: 1,
    weather: 0,
    scenic: 0,
    volcano: 0,
    observatory: 0,
    water: 0,
    wildlife: 1,
    city: 0,
  },
  playbackTypeCounts: {
    hls: 0,
    mjpeg: 0,
    mp4: 1,
    image: 0,
    embed: 1,
    external: 0,
  },
};

describe('CameraViewerModal & Sidebar Honest States', () => {
  afterEach(() => {
    vi.useRealTimers();
    delete (window as Window & { YT?: unknown }).YT;
  });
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

  it('labels MP4 clip feeds truthfully as REFRESHING VIDEO CLIP and UK feeds with distance from Barnsley', () => {
    render(
      <CameraViewerModal
        camera={TFL_CLIP_CAMERA}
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

    expect(screen.getByTestId('modal-delivery-badge')).toHaveTextContent('REFRESHING VIDEO CLIP');
    expect(screen.getByText(/from Barnsley/i)).toBeInTheDocument();
  });

  it('labels non-refreshing MP4 clips truthfully as LOOPING VIDEO CLIP and refreshes timed MP4 clips with cache-busting', () => {
    vi.useFakeTimers();
    const loopingCam: CameraRecord = {
      ...TFL_CLIP_CAMERA,
      id: 'de-hessen-loop',
      refreshSeconds: undefined,
    };

    const { unmount } = render(
      <CameraViewerModal
        camera={loopingCam}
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
    expect(screen.getByTestId('modal-delivery-badge')).toHaveTextContent('LOOPING VIDEO CLIP');
    expect(screen.getByTestId('manual-refresh-btn')).toHaveTextContent('Reload Clip');
    unmount();

    // Timed MP4 clip (refreshSeconds: 300) reloads with cache-busted _wc_t param after countdown
    const { container } = render(
      <CameraViewerModal
        camera={{ ...TFL_CLIP_CAMERA, refreshSeconds: 10 }}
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

    const video = container.querySelector('video')!;
    expect(video).toBeTruthy();
    expect(video.src).toBe('https://s3-eu-west-1.amazonaws.com/jamcams.tfl.gov.uk/00001.mp4');

    // Simulate initial clip loaded
    fireEvent.loadedData(video);

    // Advance 10 seconds -> automatic cache-busted MP4 reload
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(video.src).toContain('_wc_t=');
  });

  it('handles YouTube IFrame Player API errors (embed disabled / video unavailable) honestly with fallback alternatives', async () => {
    let capturedOnError: ((e: { data: number }) => void) | undefined;

    (window as unknown as { YT: unknown }).YT = {
      PlayerState: {
        UNSTARTED: -1,
        ENDED: 0,
        PLAYING: 1,
        PAUSED: 2,
        BUFFERING: 3,
        CUED: 5,
      },
      Player: class MockYTPlayer {
        constructor(
          _el: HTMLElement | string,
          opts: { events?: { onError?: (e: { data: number }) => void } }
        ) {
          capturedOnError = opts.events?.onError;
        }
        destroy() {}
        mute() {}
        unMute() {}
        playVideo() {}
        getIframe() {
          return null;
        }
      },
    };

    render(
      <CameraViewerModal
        camera={{
          ...WAKEFIELD_CAMERA,
          verificationMethod: 'youtube_iframe_api',
          verificationLevel: 'continuous_live_verified',
        }}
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
        allCameras={[WAKEFIELD_CAMERA, TFL_CLIP_CAMERA]}
        onSelectCamera={() => {}}
      />
    );

    // Wait microtask for loadYouTubeIframeApi().then(...)
    await act(async () => {
      await Promise.resolve();
    });
    expect(capturedOnError).toBeTypeOf('function');

    act(() => {
      capturedOnError!({ data: 150 });
    });

    expect(screen.getByTestId('viewer-error-state')).toBeInTheDocument();
    expect(screen.getByText(/disabled third-party embedded playback/i)).toBeInTheDocument();
    expect(screen.getByText('Westminster Bridge JamCam')).toBeInTheDocument();
  });

  it('shows honest empty-state card with nearest verified playable alternatives when 0 cameras match', () => {
    const onSelect = vi.fn();
    render(
      <SidebarExplorer
        allCameras={[WAKEFIELD_CAMERA, TFL_CLIP_CAMERA]}
        filteredCameras={[]}
        providers={[MOCK_PROVIDER]}
        summary={MOCK_SUMMARY}
        filters={{
          ...DEFAULT_FILTERS,
          countryCode: 'GB',
          radiusKm: 10,
          onlyPlayable: true,
        }}
        onChangeFilters={() => {}}
        favourites={[]}
        recentEntries={[]}
        onToggleFavourite={() => {}}
        onClearRecent={() => {}}
        onSelectCamera={onSelect}
        onFlyToCamera={() => {}}
        onFlyToCountry={() => {}}
        selectedCameraId={null}
      />
    );

    expect(screen.getByTestId('empty-filter-state')).toBeInTheDocument();
    expect(screen.getByText(/Nearest Verified Playable Cameras to Barnsley/i)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Wakefield Cathedral Peregrine Spire Cam'));
    expect(onSelect).toHaveBeenCalledWith(WAKEFIELD_CAMERA);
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
