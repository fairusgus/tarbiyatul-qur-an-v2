import { test, expect } from '@playwright/test';

test('full navigation test with cache bypass', async ({ page }) => {
  const errors: string[] = [];
  
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
    console.log('CONSOLE:', msg.text());
  });
  
  page.on('pageerror', err => errors.push(err.message));

  // Login
  await page.goto('https://debug-awaiting-cache-bypass.tarbiyatul-quran.pages.dev', { waitUntil: 'networkidle' });
  await page.waitForLoadState('networkidle');
  await page.fill('#login-email', 'pitoedien@gmail.com');
  await page.fill('#login-password', 'pitoedien');
  await page.click('button[type="submit"]');
  
  // Tunggu redirect
  await page.waitForURL('**/', { timeout: 15000 });
  console.log('Login berhasil, URL:', page.url());
  
  await page.screenshot({ path: 'test-results/step-login-success.png', fullPage: true });
  
  // Klik menu Akademik & Jadwal
  const akademikBtn = page.locator('button:has-text("Akademik & Jadwal")');
  await akademikBtn.waitFor({ state: 'visible', timeout: 15000 });
  await akademikBtn.click();
  console.log('Menu Akademik diklik');
  
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'test-results/step-akademik-opened.png', fullPage: true });
  
  // Cek tab Mapel & Guru
  const mapelTab = page.locator('button:has-text("Mapel & Guru")');
  const mapelVisible = await mapelTab.isVisible();
  console.log('Mapel tab visible:', mapelVisible);
  
  console.log('Total errors:', errors.length);
  if (errors.length > 0) console.log('Errors:', errors.slice(0, 10));
  
  // Assert tidak ada error
  expect(errors.length).toBe(0);
});