import { test, expect } from '@playwright/test';

test('Login dan Buat Akun Dummy Zizou', async ({ page }) => {
  console.log('1. Membuka situs...');
  await page.goto('https://tarbiyatul-quran.pages.dev');

  console.log('2. Mengisi form login...');
  await page.fill('#login-email', 'pitoedien@gmail.com');
  await page.fill('#login-password', 'pitoedien');

  const submitBtn = page.locator('button[type="submit"]').first();
  await submitBtn.click();

  console.log('3. Menunggu masuk ke dashboard...');
  await page.waitForURL('**/', { timeout: 15000 });
  await page.waitForTimeout(3000); // Pastikan state render selesai

  console.log('4. Mencari menu Akun & Hak akses...');
  const rbacNav = page.locator('button:has-text("Akun & Hak akses")').first();
  await rbacNav.click();

  console.log('5. Buka tab Daftar Akun...');
  const tabAkun = page.locator('button:has-text("Daftar Akun")').first();
  await tabAkun.click();

  console.log('6. Klik tombol Tambah Akun...');
  const tambahBtn = page.locator('button:has-text("Tambah Akun")').first();
  await tambahBtn.click();

  console.log('7. Mengisi form akun dummy zizou...');
  await page.fill('input[type="text"]', 'zizou');
  // Isi email
  await page.fill('input[type="email"]', 'zizou@gmail.com');
  // Isi password
  await page.fill('input[type="password"]', 'pitoedien');

  console.log('8. Submit pembuatan akun...');
  const saveBtn = page.locator('button:has-text("Buat Akun")').first();
  await saveBtn.click();

  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'zizou-result.png', fullPage: true });
  console.log('Selesai! Screenshot disimpan ke zizou-result.png');
});
