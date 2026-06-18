import { test, expect, chromium } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const chromiumExt = path.resolve(__dirname, '../../extensions/chromium/dist');
const firefoxExt = path.resolve(__dirname, '../../extensions/firefox/dist');
const fixturesPage = path.resolve(__dirname, '../fixtures/test-page.html');

test.describe('Chromium extension', () => {
  test('loads and shows floating button', async () => {
    const context = await chromium.launchPersistentContext('', {
      headless: false,
      args: [
        `--disable-extensions-except=${chromiumExt}`,
        `--load-extension=${chromiumExt}`,
      ],
    });

    try {
      const page = await context.newPage();
      await page.goto(`file://${fixturesPage}`);

      await page.waitForSelector('[data-safelabs-ui="floating-button"]', { timeout: 15000 });
      const btn = page.locator('[data-safelabs-ui="floating-button"]');
      await expect(btn).toBeAttached();
    } finally {
      await context.close();
    }
  });

  test('report overlay opens without submitting form', async () => {
    const context = await chromium.launchPersistentContext('', {
      headless: false,
      args: [
        `--disable-extensions-except=${chromiumExt}`,
        `--load-extension=${chromiumExt}`,
      ],
    });

    try {
      const page = await context.newPage();
      await page.goto(`file://${fixturesPage}`);

      await page.waitForSelector('[data-safelabs-ui="floating-button"]', { timeout: 15000 });
      await page.locator('[data-safelabs-ui="floating-button"] button').click();
      await page.waitForSelector('[data-safelabs-ui="report-overlay"]', { timeout: 5000 });

      const submitted = await page.evaluate(() => (window as { formSubmitted?: boolean }).formSubmitted);
      expect(submitted).toBeFalsy();
    } finally {
      await context.close();
    }
  });
});

test.describe('Firefox extension build', () => {
  test('manifest exists and is valid', async () => {
    const fs = await import('node:fs/promises');
    const manifest = JSON.parse(await fs.readFile(path.join(firefoxExt, 'manifest.json'), 'utf8'));
    expect(manifest.name).toBe('SafeLabs Report');
    expect(manifest.browser_specific_settings.gecko.id).toBeTruthy();
  });
});

test.describe('Chromium extension build', () => {
  test('manifest exists and is valid MV3', async () => {
    const fs = await import('node:fs/promises');
    const manifest = JSON.parse(await fs.readFile(path.join(chromiumExt, 'manifest.json'), 'utf8'));
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.background.service_worker).toBe('background.js');
  });
});
