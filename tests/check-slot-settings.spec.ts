import { test, expect } from '@playwright/test';

test('check slot settings', async ({ page }) => {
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
  await page.waitForURL('**/', { timeout: 15000 });
  
  // Buka menu Akademik & Jadwal
  await page.click('button:has-text("Akademik & Jadwal")');
  await page.waitForTimeout(1000);
  
  // Klik tombol "Atur Jam Pelajaran"
  await page.click('button:has-text("Atur Jam Pelajaran")');
  await page.waitForTimeout(1000);
  
  // Screenshot modal
  await page.screenshot({ path: 'test-results/slot-settings-modal.png', fullPage: true });
  
  // Cek isi modal
  const modalContent = await page.locator('[role="dialog"]').textContent();
  console.log('Modal content length:', modalContent?.length);
  
  // Cek ada placeholder "Tutup" atau ada form pengaturan jam
  const hasForm = modalContent && modalContent.length > 100;
  console.log('Has form settings:', hasForm);
  
  // Tutup modal
  await page.click('button:has-text("Tutup")');
  
  console.log('Total errors:', errors.length);
  if (errors.length > 0) console.log('Errors:', errors.slice(0, 5));
});