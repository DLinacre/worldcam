import { expect, test } from '@playwright/test';

test.describe('WorldCam 2.1 Production E2E Suite — Barnsley, Yorkshire, UK & Global (Desktop & Android)', () => {
  test('validates UK & global REST APIs, quick region presets (Barnsley, Yorkshire, England, UK, World), truthful badges, viewer modal, and PWA assets', async ({
    page,
    request,
  }) => {
    // 1. Health & REST API endpoints respond without keys and include UK regional summary
    const healthRes = await request.get('/api/health');
    expect(healthRes.ok()).toBeTruthy();
    const health = await healthRes.json();
    expect(health.freeForever).toBeUndefined();
    expect(health.requiresApiKey).toBe(false);
    expect(health.version).toBe('2.1.0');
    expect(health.summary.totalRegisteredCameras).toBeGreaterThan(8000);
    expect(health.summary.supportedContinentsCount).toBe(7);
    expect(health.summary.ukCoverage.nations.length).toBe(4);
    expect(health.summary.ukCoverage.englishRegions.length).toBe(9);

    const badParamRes = await request.get('/api/cameras?limit=0');
    expect(badParamRes.status()).toBe(400);

    const barnsleyApiRes = await request.get(
      '/api/cameras?lat=53.5526&lon=-1.4797&radiusKm=50&onlyPlayable=true&limit=10'
    );
    expect(barnsleyApiRes.ok()).toBeTruthy();
    const barnsleyJson = await barnsleyApiRes.json();
    expect(barnsleyJson.totalMatched).toBeGreaterThanOrEqual(8);

    // 2. PWA Manifest & Versioned Service Worker exist
    const manifestRes = await request.get('/manifest.webmanifest');
    expect(manifestRes.ok()).toBeTruthy();
    const swRes = await request.get('/sw.js');
    expect(swRes.ok()).toBeTruthy();

    // 3. Open Main App and verify Quick Region Shortcut Bar
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'WorldCam' })).toBeVisible();
    await expect(page.getByTestId('preset-barnsley')).toBeVisible();
    await expect(page.getByTestId('preset-yorkshire')).toBeVisible();

    // 4. Switch to Directory List View & test Barnsley (50 km) preset
    await page.getByRole('tab', { name: 'List' }).click();
    await expect(page.getByRole('heading', { name: 'Global Camera Directory' })).toBeVisible();

    await page.getByTestId('preset-barnsley').click();
    await expect(page.getByText(/M1 J37 Dodworth/i).first()).toBeVisible();

    // 5. Switch to Yorkshire preset and verify Wakefield Cathedral live camera
    const yorksBtn = page.getByTestId('preset-yorkshire');
    await yorksBtn.scrollIntoViewIfNeeded();
    await yorksBtn.click();

    const searchInput = page.getByLabel('Global camera and location search');
    await searchInput.fill('Wakefield Cathedral');
    // Dismiss search dropdown focus so Directory List View cards below are unobstructed on mobile
    await page.getByRole('heading', { name: 'Global Camera Directory' }).click();
    await expect(page.getByText(/Wakefield Cathedral/i).first()).toBeVisible();

    await page.getByRole('button', { name: /Open Feed/i }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText(/from Barnsley/i).first()).toBeVisible();
    await page.getByLabel('Close camera viewer').click();

    // 6. Reset to World preset & test global search (Yavapai Point)
    const worldBtn = page.getByTestId('preset-world');
    await worldBtn.scrollIntoViewIfNeeded();
    await worldBtn.click();

    await searchInput.fill('Yavapai Point');
    await page.getByRole('heading', { name: 'Global Camera Directory' }).click();
    await expect(page.getByText(/Yavapai Point/i).first()).toBeVisible();

    // 7. Switch to Multi-Camera Live Wall
    await page.getByRole('tab', { name: /Live Wall/i }).click();
    await expect(page.getByRole('heading', { name: 'Multi-Camera Live Wall' })).toBeVisible();
  });
});
