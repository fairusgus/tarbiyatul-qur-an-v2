import { test, expect } from '@playwright/test';

test('create dummy account', async ({ page }) => {
  await page.goto('https://tarbiyatul-quran.pages.dev');
  await page.waitForLoadState('networkidle');
  
  await page.fill('#login-email', 'pitoedien@gmail.com');
  await page.fill('#login-password', 'pitoedien');
  await page.click('button[type="submit"]');
  
  // Wait longer
  await page.waitForTimeout(5000);
  await page.screenshot({ path: 'test-results/after-login.png' });
  
  const url = page.url();
  console.log('Current URL:', url);
});