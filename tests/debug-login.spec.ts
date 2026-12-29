import { test, expect } from '@playwright/test';

test('debug login', async ({ page }) => {
  // Gunakan URL deploy terbaru
  await page.goto('https://694a1c2d.tarbiyatul-quran.pages.dev');
  
  // Tampilkan console logs browser
  page.on('console', msg => console.log('BROWSER CONSOLE:', msg.text()));
  
  // Tunggu agar halaman sempat merender
  await page.waitForLoadState('domcontentloaded');
  await page.screenshot({ path: 'test-results/debug-load.png' });
  
  console.log('Page content check:', await page.content());
});
