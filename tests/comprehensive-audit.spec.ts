import { test, expect } from '@playwright/test';

const ALL_MENUS = [
  { label: 'Dashboard', selector: 'button:has-text("Dashboard")' },
  { label: 'Siswa', selector: 'button:has-text("Siswa")' },
  { label: 'Akademik & Jadwal', selector: 'button:has-text("Akademik & Jadwal")' },
  { label: 'SPP & Iuran Opsional', selector: 'button:has-text("SPP & Iuran Opsional")' },
  { label: 'PPDB & Website', selector: 'button:has-text("PPDB & Website")' },
  { label: 'Akun & Hak Akses', selector: 'button:has-text("Akun & Hak Akses")' },
];

test('comprehensive menu audit', async ({ page }) => {
  const errors: string[] = [];
  
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  
  page.on('pageerror', err => errors.push(err.message));

  // Login
  await page.goto('https://debug-awaiting-cache-bypass.tarbiyatul-quran.pages.dev', { waitUntil: 'networkidle' });
  await page.waitForLoadState('networkidle');
  await page.fill('#login-email', 'pitoedien@gmail.com');
  await page.fill('#login-password', 'pitoedien');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/', { timeout: 15000 });
  
  // Audit setiap menu
  for (const menu of ALL_MENUS) {
    console.log('Menguji menu:', menu.label);
    
    try {
      const btn = page.locator(menu.selector);
      await btn.waitFor({ state: 'visible', timeout: 10000 });
      await btn.click();
      
      // Tunggu load
      await page.waitForTimeout(2000);
      
      // Cek konten
      const bodyContent = await page.locator('body').innerHTML();
      const hasContent = bodyContent.length > 1000;
      
      console.log(`  ${menu.label}: ${hasContent ? 'OK' : 'BLANK'}`);
      
      if (!hasContent) {
        console.log(`  ERROR: Menu ${menu.label} blank`);
      }
      
      // Screenshot tiap menu
      await page.screenshot({ path: `test-results/menu-${menu.label.toLowerCase().replace(/ & /g, '_').replace(/ /g, '-')}.png`, fullPage: true });
      
    } catch (e: any) {
      console.log(`  ERROR: ${menu.label} - ${e.message}`);
    }
  }
  
  console.log('\n=== HASIL AUDIT ===');
  console.log('Total errors:', errors.length);
  if (errors.length > 0) {
    console.log('Error list:', errors.slice(0, 10));
  }
  
  expect(errors.length).toBe(0);
});