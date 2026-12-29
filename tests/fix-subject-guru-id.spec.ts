import { test, expect } from '@playwright/test';

test('verify no subject FK errors on dashboard', async ({ page }) => {
  const errors: string[] = [];
  
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
    console.log('CONSOLE:', msg.text());
  });
  
  page.on('pageerror', err => errors.push(err.message));

  // Login
  await page.goto('https://fix-subject-guru-id.tarbiyatul-quran.pages.dev', { waitUntil: 'networkidle' });
  await page.waitForLoadState('networkidle');
  await page.fill('#login-email', 'pitoedien@gmail.com');
  await page.fill('#login-password', 'pitoedien');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/', { timeout: 15000 });
  
  // Screenshot dashboard
  await page.screenshot({ path: 'test-results/dashboard-fixed.png', fullPage: true });
  
  // Cek tidak ada error 409/FK di console
  const errors409 = errors.filter(e => e.includes('409') || e.includes('Conflict') || e.includes('foreign key'));
  console.log('Error 409/FK count:', errors409.length);
  if (errors409.length > 0) console.log('Errors:', errors409);
  
  console.log('Total JS errors:', errors.length);
  expect(errors409.length).toBe(0);
});