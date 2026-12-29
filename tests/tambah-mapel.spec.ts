import { test, expect } from '@playwright/test';

test('tambah mapel', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  await page.goto('http://localhost:5173');
  await page.fill('input#login-email', 'pitoedien@gmail.com');
  await page.fill('input#login-password', 'pitoedien');
  await page.click('button[type="submit"]');
  await page.waitForLoadState('networkidle');

  await page.click('button:has-text("Akademik & Jadwal")');
  await page.click('button:has-text("Mapel & Guru")');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'setelah-klik-mapel.png', fullPage: true });

  const btn = page.locator('button:has-text("Tambah Mapel")');
  if (await btn.isVisible()) {
    await btn.click();
    await page.fill('input[placeholder="contoh: Matematika"]', 'Bahasa Indonesia');
    await page.fill('input[placeholder="contoh: MAT IPA"]', 'BIN');
    await page.fill('input[type="number"] >> nth=1', '75');
    await page.selectOption('select >> nth=0', 'Wajib');
    await page.click('button:has-text("Simpan")');
    await page.screenshot({ path: 'daftar-mapel-setelah-simpan.png', fullPage: true });
  } else {
    console.log('User tidak memiliki akses Tambah Mapel');
  }

  console.log('Console errors:', consoleErrors);
  expect(consoleErrors).toEqual([]);
});
