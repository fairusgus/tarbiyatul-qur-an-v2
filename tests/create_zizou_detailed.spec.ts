import { test, expect } from '@playwright/test';

test('Login dan Buat Akun Dummy Zizou Detailed', async ({ page }) => {
  page.on('console', msg => console.log('BROWSER LOG:', msg.text()));

  await page.goto('https://tarbiyatul-quran.pages.dev');

  await page.fill('#login-email', 'pitoedien@gmail.com');
  await page.fill('#login-password', 'pitoedien');
  await page.locator('button[type="submit"]').first().click();

  await page.waitForTimeout(4000);

  // Klik menu Akun & Hak akses
  const rbacNav = page.locator('button:has-text("Akun & Hak akses")').first();
  await rbacNav.click();
  await page.waitForTimeout(1000);

  // Klik tab Daftar Akun
  const tabAkun = page.locator('button:has-text("Daftar Akun")').first();
  await tabAkun.click();
  await page.waitForTimeout(1000);

  // Klik Tambah Akun
  const tambahBtn = page.locator('button:has-text("Tambah Akun")').first();
  await tambahBtn.click();
  await page.waitForTimeout(1000);

  // Isi modal menggunakan label spesifik atau urutan input
  const inputs = page.locator('.fixed.inset-0 input, [role="dialog"] input');
  await inputs.nth(0).fill('zizou'); // Nama
  await inputs.nth(1).fill('zizou@gmail.com'); // Email
  await inputs.nth(2).fill('pitoedien'); // Password

  // Submit
  const saveBtn = page.locator('button:has-text("Buat Akun")').first();
  await saveBtn.click();
  await page.waitForTimeout(4000);

  await page.screenshot({ path: 'zizou-detailed-result.png', fullPage: true });
});
