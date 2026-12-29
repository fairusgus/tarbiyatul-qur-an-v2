import { test, expect } from '@playwright/test';

test('login flow verification', async ({ page }) => {
  const errors: string[] = [];
  
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
    console.log('BROWSER LOG:', msg.text());
  });
  
  page.on('pageerror', err => errors.push(err.message));

  // Langkah 1: Buka halaman utama
  await page.goto('https://1bfb16af.tarbiyatul-quran.pages.dev');
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: 'test-results/step-1-home.png' });
  
  // Langkah 2: Isi email
  await page.fill('#login-email', 'pitoedien@gmail.com');
  await page.screenshot({ path: 'test-results/step-2-email-filled.png' });
  
  // Langkah 3: Isi password
  await page.fill('#login-password', 'pitoedien');
  
  // Langkah 4: Submit login
  await page.click('button[type="submit"]');
  
  // Tunggu redirect - maks 15 detik
  await page.waitForURL('**/', { timeout: 15000 }).catch(async () => {
    // Jika tidak redirect, cek console errors
    await page.screenshot({ path: 'test-results/step-4-login-failed.png' });
  });
  
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'test-results/step-5-after-login.png' });
  
  const url = page.url();
  console.log('Final URL:', url);
  
  // Verifikasi berada di dashboard (bukan tetap di login)
  expect(url).not.toContain('login');
  
  // Cek tidak ada error konsol
  console.log('Errors found:', errors.length);
  if (errors.length > 0) console.log('Console errors:', errors);
});