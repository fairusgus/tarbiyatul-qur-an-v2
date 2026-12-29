import { test, expect } from '@playwright/test';

test('dynamic time slots feature verification', async ({ page }) => {
  const errors: string[] = [];
  
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
    console.log('CONSOLE:', msg.text());
  });
  
  page.on('pageerror', err => errors.push(err.message));

  // Login
  await page.goto('https://feature-dynamic-slots.tarbiyatul-quran.pages.dev', { waitUntil: 'networkidle' });
  await page.waitForLoadState('networkidle');
  await page.fill('#login-email', 'pitoedien@gmail.com');
  await page.fill('#login-password', 'pitoedien');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/', { timeout: 15000 });
  
  // Buka menu Akademik & Jadwal
  await page.click('button:has-text("Akademik & Jadwal")');
  await page.waitForTimeout(1500);
  
  // Pastikan tab Jadwal aktif
  const jadwalTab = page.locator('button:has-text("Jadwal")').first();
  if (await jadwalTab.isVisible()) {
    await jadwalTab.click();
    await page.waitForTimeout(1000);
  }
  
  // Klik "Atur Jam Pelajaran"
  const aturJamBtn = page.locator('button:has-text("Atur Jam Pelajaran")');
  await aturJamBtn.waitFor({ state: 'visible', timeout: 10000 });
  await aturJamBtn.click();
  await page.waitForTimeout(1500);
  
  // Screenshot modal pengaturan jam dinamis
  await page.screenshot({ path: 'test-results/dynamic-slots-modal.png', fullPage: true });
  
  // Verifikasi ada tombol tambah slot di dalam dialog
  const tambahBtn = page.locator('[role="dialog"] button:has-text("Tambah Slot")');
  await expect(tambahBtn).toBeVisible();
  
  // Tutup modal
  await page.click('button:has-text("Tutup")');
  
  console.log('Total errors:', errors.length);
  expect(errors.length).toBe(0);
});