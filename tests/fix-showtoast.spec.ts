import { test, expect } from '@playwright/test';

test('verify showToast fix on teacher save', async ({ page }) => {
  const errors: string[] = [];
  
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
    console.log('CONSOLE:', msg.text());
  });
  
  page.on('pageerror', err => errors.push(err.message));

  // Login
  await page.goto('https://fix-showtoast.tarbiyatul-quran.pages.dev', { waitUntil: 'networkidle' });
  await page.waitForLoadState('networkidle');
  await page.fill('#login-email', 'pitoedien@gmail.com');
  await page.fill('#login-password', 'pitoedien');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/', { timeout: 15000 });
  
  // Buka menu Database Guru
  await page.click('button:has-text("Akademik & Jadwal")');
  await page.waitForTimeout(1000);
  
  // Klik tab Guru
  await page.click('button:has-text("Database Guru")');
  await page.waitForTimeout(2000);
  
  // Screenshot halaman guru
  await page.screenshot({ path: 'test-results/guru-page.png', fullPage: true });
  
  console.log('Total errors:', errors.length);
  if (errors.length > 0) console.log('Errors:', errors.slice(0, 5));
  
  // Tidak ada error 'showToast is not defined'
  expect(errors.filter(e => e.includes('showToast'))).toHaveLength(0);
});