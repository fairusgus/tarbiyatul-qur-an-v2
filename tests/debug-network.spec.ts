import { test, expect } from '@playwright/test';

test('debug login network', async ({ page }) => {
  page.on('response', response => {
    if (response.url().includes('auth')) {
        console.log('Auth response:', response.status(), response.url());
    }
  });
  
  await page.goto('https://tarbiyatul-quran.pages.dev');
  await page.fill('#login-email', 'pitoedien@gmail.com');
  await page.fill('#login-password', 'pitoedien');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(5000);
});