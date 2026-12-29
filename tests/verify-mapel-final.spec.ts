import { test, expect } from '@playwright/test';

test('final verification of mapel tab', async ({ page }) => {
  await page.goto('https://1bfb16af.tarbiyatul-quran.pages.dev', { waitUntil: 'networkidle' });
  await page.fill('#login-email', 'pitoedien@gmail.com');
  await page.fill('#login-password', 'pitoedien');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/', { timeout: 15000 });
  
  // Buka menu Akademik & Jadwal (asumsi parent menu)
  await page.click('text=Akademik & Jadwal');
  
  // Klik tombol tab "Mapel & Guru" yang ada di AcademicKbmView
  const mapelTab = page.locator('button', { hasText: 'Mapel & Guru' });
  await mapelTab.waitFor({ state: 'visible', timeout: 10000 });
  await mapelTab.click();
  await page.waitForTimeout(2000);
  
  // Screenshot untuk verifikasi
  await page.screenshot({ path: 'test-results/mapel-tab-final.png', fullPage: true });
});
