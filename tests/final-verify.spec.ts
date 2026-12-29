import { test, expect } from '@playwright/test';

test('final verification of mapel tab with null-coalescing fix', async ({ page }) => {
  const errors: string[] = [];
  
  page.on('console', msg => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
      console.log('CONSOLE ERROR:', msg.text());
    }
  });
  
  page.on('pageerror', err => {
    errors.push(err.message);
    console.log('PAGE ERROR:', err.message);
  });

  // Login
  await page.goto('https://1bfb16af.tarbiyatul-quran.pages.dev', { waitUntil: 'networkidle' });
  await page.fill('#login-email', 'pitoedien@gmail.com');
  await page.fill('#login-password', 'pitoedien');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/', { timeout: 15000 });
  
  // Buka Akademik & Jadwal
  await page.click('button:has-text("Akademik & Jadwal")');
  await page.waitForTimeout(1500);
  
  // Buka tab Mapel & Guru
  const mapelTab = page.locator('button:has-text("Mapel & Guru")');
  await mapelTab.waitFor({ state: 'visible', timeout: 10000 });
  await mapelTab.click();
  await page.waitForTimeout(2000);
  
  // Verifikasi tidak ada error di console
  console.log('Total console/page errors:', errors.length);
  expect(errors.length).toBe(0);
  
  await page.screenshot({ path: 'test-results/final-success.png', fullPage: true });
});