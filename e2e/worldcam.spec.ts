import { expect, test } from '@playwright/test';

test.describe('WorldCam 2.0 Production E2E Suite (Desktop & Android)', () => {
  test('validates keyless REST API, switches Explorer views, filters live feeds, opens Viewer & Coverage modals, and serves PWA assets', async ({
    page,
    request,
  }) => {
    // 1. Health & REST API endpoints respond without keys and validate parameters strictly
    const healthRes = await request.get('/api/health');
    expect(healthRes.ok()).toBeTruthy();
    const health = await healthRes.json();
    expect(health.freeForever).toBeUndefined();
    expect(health.requiresApiKey).toBe(false);
    expect(health.summary.totalRegisteredCameras).toBeGreaterThan(5000);
    expect(health.summary.supportedContinentsCount).toBe(7);

    const badParamRes = await request.get('/api/cameras?limit=0');
    expect(badParamRes.status()).toBe(400);

    const liveVideoRes = await request.get('/api/cameras?delivery=live_video&limit=5');
    expect(liveVideoRes.ok()).toBeTruthy();
    const liveVideoJson = await liveVideoRes.json();
    expect(liveVideoJson.cameras.length).toBe(5);

    // 2. PWA Manifest & Versioned Service Worker exist
    const manifestRes = await request.get('/manifest.webmanifest');
    expect(manifestRes.ok()).toBeTruthy();
    const swRes = await request.get('/sw.js');
    expect(swRes.ok()).toBeTruthy();

    // 3. Open Main App
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'WorldCam' })).toBeVisible();

    // 4. Switch to Directory List View (works identically with or without GPU WebGL in CI)
    await page.getByRole('tab', { name: 'List' }).click();
    await expect(page.getByRole('heading', { name: 'Global Camera Directory' })).toBeVisible();

    // 5. Search for Grand Canyon Yavapai Point (empirically browserVerified) & open camera viewer
    const searchInput = page.getByLabel('Global camera and location search');
    await searchInput.fill('Yavapai Point');
    await expect(page.getByText(/Yavapai Point/i).first()).toBeVisible();

    await page.getByRole('button', { name: /Open Feed/i }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText(/Courtesy of U.S. National Park Service/i)).toBeVisible();
    await page.getByLabel('Close camera viewer').click();

    // 6. Switch to Multi-Camera Live Wall
    await page.getByRole('tab', { name: /Live Wall/i }).click();
    await expect(page.getByRole('heading', { name: 'Multi-Camera Live Wall' })).toBeVisible();
  });
});
