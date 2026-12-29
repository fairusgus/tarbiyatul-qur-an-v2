import { test, expect } from '@playwright/test';

test('create dummy account', async ({ page }) => {
  await page.goto('https://tarbiyatul-quran.pages.dev');
  await page.waitForLoadState('networkidle');
  
  await page.fill('#login-email', 'pitoedien@gmail.com');
  await page.fill('#login-password', 'pitoedien');
  
  // Try pressing enter
  await page.keyboard.press('Enter');
  
  await page.waitForTimeout(5000);
  const url = page.url();
  console.log('Current URL:', url);
  await page.screenshot({ path: 'test-results/after-login-enter.png' });
});