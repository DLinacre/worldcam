import { expect, test } from '@playwright/test';

test.describe('WorldCam Production E2E Smoke Suite (Desktop & Android)', () => {
  test('loads explorer, switches views, searches cameras, opens viewer, and exposes PWA manifest', async ({
    page,
    request,
  }) => {
    // 1. Health & REST API endpoints respond without keys
    const healthRes = await request.get('/api/health');
    expect(healthRes.ok()).toBeTruthy();
    const health = await healthRes.json();
    expect(health.freeForever).toBe(true);
    expect(health.requiresApiKey).toBe(false);
    expect(health.summary.totalRegisteredCameras).toBeGreaterThan(5000);

    // 2. PWA Manifest & Service Worker exist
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

    // 5. Search for Old Faithful Geyser & open camera viewer
    const searchInput = page.getByLabel('Global camera and location search');
    await searchInput.fill('Old Faithful');
    await expect(page.getByText(/Old Faithful Geyser/i).first()).toBeVisible();

    await page.getByRole('button', { name: /Open Feed/i }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText(/Courtesy of U.S. National Park Service/i)).toBeVisible();
  });
});
