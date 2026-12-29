import { test, expect } from '@playwright/test';

test('create dummy account', async ({ page }) => {
  await page.goto('https://tarbiyatul-quran.pages.dev');
  await page.waitForLoadState('networkidle');
  
  await page.fill('#login-email', 'pitoedien@gmail.com');
  await page.fill('#login-password', 'pitoedien');
  await page.click('button[type="submit"]');
  
  // Wait specifically for dashboard element instead of URL change
  await page.waitForSelector('text="Akun & Hak akses"', { timeout: 10000 });
  
  await page.click('text=Akun & Hak akses');
  await page.click('text=Daftar Akun');
  
  await page.waitForSelector('button:has-text("Tambah")');
  await page.click('button:has-text("Tambah")');
  
  await page.fill('input[name="name"]', 'zizou');
  await page.fill('input[name="email"]', 'zizou@gmail.com');
  await page.fill('input[name="password"]', 'pitoedien');
  
  await page.click('button:has-text("Simpan")');

  await page.waitForTimeout(5000);
  await page.screenshot({ path: 'test-results/final-success.png' });
});