import { expect, test } from '@playwright/test';

interface ApiCameraItem {
  id: string;
  name: string;
  playbackType: string;
  playbackUrl: string | null;
  sourceUrl: string;
  refreshSeconds?: number;
  status: string;
}

test.describe('WorldCam 2.2 Production E2E Suite — Desktop & Mobile Android (Real Catalog Data)', () => {
  test('1. First-use Barnsley (50 km) default, nearest-first sorting, radius filter, saved region persistence, and zero auto-geolocation', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      (window as unknown as { __geoCalls: number }).__geoCalls = 0;
      if (navigator.geolocation) {
        const orig = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);
        navigator.geolocation.getCurrentPosition = (...args) => {
          (window as unknown as { __geoCalls: number }).__geoCalls += 1;
          return orig(...args);
        };
      }
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'WorldCam' })).toBeVisible();

    // Brand-new visitor defaults to Barnsley (50 km) without auto-requesting geolocation
    await expect(page.getByTestId('preset-barnsley')).toHaveAttribute('aria-pressed', 'true');
    const geoCallsOnLoad = await page.evaluate(
      () => (window as unknown as { __geoCalls: number }).__geoCalls
    );
    expect(geoCallsOnLoad).toBe(0);

    // Switch to List view and verify nearest-first Haversine distance ordering from Barnsley
    await page.getByRole('tab', { name: 'List' }).click();
    const main = page.locator('main');
    await expect(main.getByRole('heading', { name: 'Global Camera Directory' })).toBeVisible();
    await expect(main.getByText(/M1 J37/i).first()).toBeVisible();

    const distanceTexts = await main
      .locator('span')
      .filter({ hasText: /^\d+(\.\d+)?\s*(km|m)\s+from\s+/i })
      .allTextContents();
    expect(distanceTexts.length).toBeGreaterThanOrEqual(4);

    const parseKm = (raw: string): number => {
      const m = raw.trim().match(/^([\d,.]+)\s*(km|m)\b/i);
      if (!m) return 0;
      const val = parseFloat(m[1].replace(/,/g, ''));
      return m[2].toLowerCase() === 'm' ? val / 1000 : val;
    };
    const firstFiveKm = distanceTexts.slice(0, 5).map(parseKm);
    for (let i = 0; i < firstFiveKm.length - 1; i++) {
      expect(firstFiveKm[i]).toBeLessThanOrEqual(firstFiveKm[i + 1] + 0.15);
    }

    // Test radius filter control (Desktop sidebar or Mobile Android drawer)
    const desktopRadius25 = page.locator('aside').getByTestId('radius-25km').first();
    if (await desktopRadius25.isVisible()) {
      await desktopRadius25.click();
    } else {
      await page.getByRole('button', { name: /Explore & Filter/i }).click();
      await page.getByTestId('radius-25km').last().click();
      await page.getByLabel('Close explorer drawer').click();
    }
    const afterRadiusTexts = await main
      .locator('span')
      .filter({ hasText: /^\d+(\.\d+)?\s*(km|m)\s+from\s+/i })
      .allTextContents();
    expect(afterRadiusTexts.length).toBeGreaterThanOrEqual(4);
    for (const txt of afterRadiusTexts.slice(0, 6)) {
      expect(parseKm(txt)).toBeLessThanOrEqual(25.1);
    }

    // Switch to World preset and verify choice persists across full reload (never overwritten)
    const worldBtn = page.getByTestId('preset-world');
    await worldBtn.scrollIntoViewIfNeeded();
    await worldBtn.click();
    await expect(worldBtn).toHaveAttribute('aria-pressed', 'true');

    await page.reload();
    await expect(page.getByTestId('preset-world')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('preset-barnsley')).toHaveAttribute('aria-pressed', 'false');
  });

  test('2. Camera search, external-only link behaviour, camera switching, fullscreen, and mobile landscape layout', async ({
    page,
    request,
  }) => {
    const healthRes = await request.get('/api/health');
    expect(healthRes.ok()).toBeTruthy();
    const health = await healthRes.json();
    expect(health.version).toBe('2.2.0');
    expect(health.requiresApiKey).toBe(false);
    expect(health.summary.verificationBreakdown).toBeTruthy();
    // External-only cameras are never counted in playable totals
    expect(health.summary.totalInPagePlayable).toBe(
      health.summary.liveVideoCameras +
        (health.summary.embedPermittedCameras ?? 0) +
        health.summary.refreshingClipCameras +
        health.summary.periodicSnapshotCameras
    );

    await page.goto('/?preset=barnsley');
    await page.getByRole('tab', { name: 'List' }).click();
    const main = page.locator('main');
    await expect(main.getByText(/M1 J37/i).first()).toBeVisible();

    // External-only camera opens honest disclosure modal with valid HTTPS official link
    await main.getByRole('button', { name: /Inspect Source/i }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId('modal-delivery-badge')).toContainText(
      'OFFICIAL EXTERNAL LINK'
    );
    await expect(dialog.getByTestId('viewer-external-state')).toBeVisible();
    const extLink = dialog.getByRole('link', { name: /Open Official Live Camera Page/i });
    await expect(extLink).toHaveAttribute('href', /^https:\/\//);
    await expect(extLink).toHaveAttribute('target', '_blank');

    // Switch directly to next camera in list using modal navigation
    const initialTitle = await dialog.locator('#camera-viewer-title').textContent();
    const nextBtn = dialog.getByLabel('Next camera');
    await expect(nextBtn).toBeEnabled();
    await nextBtn.click();
    await expect(dialog.locator('#camera-viewer-title')).not.toHaveText(initialTitle || '');
    expect(page.url()).toContain('cam=');
    await dialog.getByLabel('Close camera viewer').click();

    // Global camera search finds Yorkshire & global cameras
    const yorksBtn = page.getByTestId('preset-yorkshire');
    await yorksBtn.scrollIntoViewIfNeeded();
    await yorksBtn.click();

    const searchInput = page.getByLabel('Global camera and location search');
    await searchInput.fill('Wincobank Hill');
    await searchInput.press('Enter');
    await expect(main.getByText(/Wincobank Hill/i).first()).toBeVisible();

    await searchInput.fill('Parkinson Tower');
    await searchInput.press('Enter');
    await expect(main.getByText(/Parkinson Tower/i).first()).toBeVisible();

    // Open playable camera and test fullscreen toggle + landscape viewport resilience
    await main.getByRole('button', { name: /Open Feed/i }).first().click();
    await expect(dialog).toBeVisible();
    const fsBtn = dialog.getByTestId('fullscreen-toggle-btn');
    await expect(fsBtn).toBeVisible();
    await fsBtn.click();
    await fsBtn.click();

    // Rotate to landscape viewport (e.g. POCO F7 landscape 915x412)
    await page.setViewportSize({ width: 915, height: 412 });
    await expect(dialog.locator('#camera-viewer-title')).toBeVisible();
    await dialog.getByLabel('Close camera viewer').click();
    await expect(dialog).toBeHidden();
  });

  test('3. Real still-image naturalWidth + auto-refresh, real MP4 video playback progress + timed refresh, and LOOPING VIDEO CLIP distinction', async ({
    page,
    request,
  }) => {
    test.setTimeout(90_000);

    // A) Real UK snapshot camera: naturalWidth > 0 + timed cache-busted refresh
    const snapRes = await request.get(
      '/api/cameras?country=GB&format=image&onlyPlayable=true&limit=5'
    );
    const snapJson = (await snapRes.json()) as { cameras: ApiCameraItem[] };
    expect(snapJson.cameras.length).toBeGreaterThan(0);
    const snapCam = snapJson.cameras[0];

    await page.clock.install();
    const requestedSnapUrls: string[] = [];
    page.on('request', (req) => {
      if (snapCam.playbackUrl && req.url().startsWith(snapCam.playbackUrl.split('?')[0])) {
        requestedSnapUrls.push(req.url());
      }
    });

    await page.goto(`/?cam=${encodeURIComponent(snapCam.id)}`);
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId('modal-delivery-badge')).toContainText(
      'PERIODIC SNAPSHOT'
    );

    const stageImg = dialog.getByTestId('viewer-media-stage').locator('img').first();
    await expect(stageImg).toBeVisible({ timeout: 20_000 });
    await expect
      .poll(
        async () =>
          stageImg.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0),
        { timeout: 20_000 }
      )
      .toBe(true);

    await expect(dialog.getByTestId('last-refresh-status')).toContainText(/Updated/i);

    // Fast-forward past snapshot refresh interval and verify automatic cache-busted fetch
    const snapIntervalMs = ((snapCam.refreshSeconds ?? 300) + 3) * 1000;
    await page.clock.fastForward(snapIntervalMs);
    await expect
      .poll(() => requestedSnapUrls.some((u) => u.includes('_wc_t=')), {
        timeout: 15_000,
      })
      .toBe(true);

    // B) Real TfL JamCam MP4 clip: genuine video playback progress + timed cache-busted refresh
    const mp4Res = await request.get(
      '/api/cameras?provider=tfl-jamcams&onlyPlayable=true&limit=5'
    );
    const mp4Json = (await mp4Res.json()) as { cameras: ApiCameraItem[] };
    expect(mp4Json.cameras.length).toBeGreaterThan(0);
    const mp4Cam = mp4Json.cameras[0];

    await page.goto(`/?cam=${encodeURIComponent(mp4Cam.id)}`);
    await expect(dialog.getByTestId('modal-delivery-badge')).toContainText(
      'REFRESHING VIDEO CLIP'
    );

    const video = dialog.getByTestId('viewer-media-stage').locator('video').first();
    await expect(video).toBeVisible({ timeout: 20_000 });
    await expect
      .poll(
        async () =>
          video.evaluate(
            (v: HTMLVideoElement) => v.readyState >= 2 && v.videoWidth > 0
          ),
        { timeout: 25_000 }
      )
      .toBe(true);

    // Verify genuine video playback progression (currentTime advances)
    const tStart = await video.evaluate((v: HTMLVideoElement) => {
      v.muted = true;
      v.play().catch(() => {});
      return v.currentTime;
    });
    await expect
      .poll(
        async () =>
          video.evaluate(
            (v: HTMLVideoElement, initial: number) =>
              v.currentTime > initial || v.currentTime > 0.15,
            tStart
          ),
        { timeout: 12_000 }
      )
      .toBe(true);

    // Fast-forward 303s and confirm <video> reloads with cache-busted _wc_t parameter
    await page.clock.fastForward(303_000);
    await expect
      .poll(
        async () => video.evaluate((v: HTMLVideoElement) => v.src.includes('_wc_t=')),
        { timeout: 10_000 }
      )
      .toBe(true);

    // C) Non-refreshing MP4 provider (Hessen Mobil) is labelled LOOPING VIDEO CLIP, not REFRESHING
    const loopRes = await request.get(
      '/api/cameras?provider=hessen-mobil-de&onlyPlayable=true&limit=1'
    );
    const loopJson = (await loopRes.json()) as { cameras: ApiCameraItem[] };
    if (loopJson.cameras.length > 0) {
      await page.goto(`/?cam=${encodeURIComponent(loopJson.cameras[0].id)}`);
      await expect(dialog.getByTestId('modal-delivery-badge')).toContainText(
        'LOOPING VIDEO CLIP'
      );
      await expect(dialog.getByTestId('manual-refresh-btn')).toContainText('Reload Clip');
    }
  });

  test('4. YouTube IFrame Player API error handling and broken-feed retry recovery', async ({
    page,
    request,
  }) => {
    // A) Broken-feed recovery on transient network failure -> Retry Now loads real feed
    const snapRes = await request.get(
      '/api/cameras?country=GB&format=image&onlyPlayable=true&limit=2'
    );
    const snapJson = (await snapRes.json()) as { cameras: ApiCameraItem[] };
    const realSnap = snapJson.cameras[0];
    expect(realSnap?.playbackUrl).toBeTruthy();

    let blockFirstAttempt = true;
    await page.route(
      (url) => url.href.startsWith(realSnap.playbackUrl!.split('?')[0]),
      async (route) => {
        if (blockFirstAttempt) {
          blockFirstAttempt = false;
          await route.abort('failed');
          return;
        }
        await route.continue();
      }
    );

    await page.goto(`/?cam=${encodeURIComponent(realSnap.id)}`);
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByTestId('viewer-error-state')).toBeVisible({ timeout: 15_000 });

    await dialog.getByRole('button', { name: 'Retry Now' }).click();
    const img = dialog.getByTestId('viewer-media-stage').locator('img').first();
    await expect
      .poll(
        async () =>
          img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0),
        { timeout: 20_000 }
      )
      .toBe(true);

    // B) YouTube Player API error event surfaces honest error state + official link + alternatives
    const ytRes = await request.get('/api/cameras?format=embed&country=GB&limit=5');
    const ytJson = (await ytRes.json()) as { cameras: ApiCameraItem[] };
    const ytCam = ytJson.cameras.find((c) => c.playbackUrl?.includes('youtube'));
    expect(ytCam).toBeTruthy();

    await page.route('https://www.youtube.com/iframe_api', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: `
          window.YT = {
            PlayerState: { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 },
            Player: function(el, opts) {
              setTimeout(function() {
                if (opts && opts.events && opts.events.onError) {
                  opts.events.onError({ data: 150 });
                }
              }, 50);
              this.destroy = function() {};
              this.mute = function() {};
              this.unMute = function() {};
              this.playVideo = function() {};
              this.getIframe = function() { return null; };
            }
          };
          if (typeof window.onYouTubeIframeAPIReady === 'function') {
            window.onYouTubeIframeAPIReady();
          }
        `,
      });
    });

    await page.goto(`/?cam=${encodeURIComponent(ytCam!.id)}`);
    await expect(dialog.getByTestId('viewer-error-state')).toBeVisible({ timeout: 10_000 });
    await expect(dialog).toContainText(/disabled third-party embedded playback/i);
    await expect(dialog.getByRole('link', { name: /View on Official Site/i })).toHaveAttribute(
      'href',
      ytCam!.sourceUrl
    );
  });

  test('5. PWA manifest & icon assets, Service Worker registration/SKIP_WAITING, and honest offline app shell', async ({
    page,
    context,
    request,
  }) => {
    const manifestRes = await request.get('/manifest.webmanifest');
    expect(manifestRes.ok()).toBeTruthy();
    const manifest = await manifestRes.json();
    expect(manifest.display).toBe('standalone');
    expect(Array.isArray(manifest.icons)).toBe(true);
    expect(manifest.icons.length).toBeGreaterThan(0);

    for (const icon of manifest.icons) {
      const iconRes = await request.get(icon.src);
      expect(iconRes.ok()).toBeTruthy();
    }

    const swRes = await request.get('/sw.js');
    expect(swRes.ok()).toBeTruthy();
    const swText = await swRes.text();
    expect(swText).toContain("SW_VERSION = '2.2.0'");
    expect(swText).toContain('SKIP_WAITING');

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'WorldCam' })).toBeVisible();

    // Confirm Service Worker activates cleanly
    const swActive = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      reg.active?.postMessage({ type: 'SKIP_WAITING' });
      return Boolean(reg.active);
    });
    expect(swActive).toBe(true);

    // Switch to List view while online so catalog is loaded in app shell
    await page.getByRole('tab', { name: 'List' }).click();
    const main = page.locator('main');
    await expect(main.getByRole('heading', { name: 'Global Camera Directory' })).toBeVisible();

    // Go offline: shell & directory keep working, live feeds honestly show offline notice
    await context.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await expect(page.getByTestId('header-offline-pill')).toBeVisible();

    await main.getByRole('button', { name: /Open Feed|Inspect Source/i }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByTestId('viewer-offline-state')).toBeVisible();
    await expect(dialog).toContainText(/You Are Currently Offline/i);
    await dialog.getByLabel('Close camera viewer').click();

    // Restore online connectivity
    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(page.getByTestId('header-offline-pill')).toBeHidden();
  });
});
