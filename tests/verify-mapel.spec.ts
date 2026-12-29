import { test, expect } from '@playwright/test';

test('verify mapel menu is functional and console is clean', async ({ page }) => {
  const errors: string[] = [];
  
  page.on('console', msg => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
      console.log('BROWSER ERROR:', msg.text());
    }
  });
  
  page.on('pageerror', err => {
    errors.push(err.message);
    console.log('PAGE ERROR:', err.message);
  });

  // 1. Login
  await page.goto('https://1bfb16af.tarbiyatul-quran.pages.dev', { waitUntil: 'networkidle' });
  await page.fill('#login-email', 'pitoedien@gmail.com');
  await page.fill('#login-password', 'pitoedien');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/', { timeout: 15000 });
  
  // 2. Buka menu Akademik & Jadwal
  await page.click('text=Akademik & Jadwal');
  await page.waitForTimeout(1500);
  
  // 3. Pastikan tab Mapel & Guru terbuka
  const mapelTab = page.locator('text="Mapel & Guru"');
  await mapelTab.waitFor({ state: 'visible', timeout: 10000 });
  await mapelTab.click();
  await page.waitForTimeout(2000);
  
  // 4. Verifikasi console error
  console.log('Total console errors found:', errors.length);
  expect(errors.length).toBe(0);
  
  // 5. Screenshot
  await page.screenshot({ path: 'test-results/mapel-tab-final.png', fullPage: true });
});