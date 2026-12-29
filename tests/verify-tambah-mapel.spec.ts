import { test, expect } from '@playwright/test';

test('tambah mapel verification', async ({ page }) => {
  await page.goto('https://1bfb16af.tarbiyatul-quran.pages.dev');
  await page.fill('#login-email', 'pitoedien@gmail.com');
  await page.fill('#login-password', 'pitoedien');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/', { timeout: 15000 });
  
  // Navigasi
  await page.click('text=Akademik & Jadwal');
  await page.click('text=Mapel & Guru');
  await page.waitForTimeout(2000);
  
  // Tambah
  await page.click('button:has-text("Tambah")');
  await page.fill('input[name="nama"]', 'Bahasa Indonesia');
  await page.fill('input[name="kode"]', 'BIN');
  await page.fill('input[name="kkm"]', '75');
  await page.selectOption('select[name="kelompok"]', 'Wajib');
  await page.click('button:has-text("Simpan")');
  await page.waitForTimeout(2000);
  
  // Verifikasi
  const list = page.locator('text=BIN');
  await expect(list).toBeVisible();
});
