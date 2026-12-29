import { test, expect } from '@playwright/test';

test('create dummy account', async ({ page }) => {
  await page.goto('https://tarbiyatul-quran.pages.dev');
  await page.waitForLoadState('networkidle');
  
  await page.fill('#login-email', 'pitoedien@gmail.com');
  await page.fill('#login-password', 'pitoedien');
  await page.click('button[type="submit"]');
  
  await page.waitForTimeout(5000);
  
  const content = await page.content();
  if (content.includes('Email atau kata sandi salah')) {
      console.log('Login failed: invalid credentials');
  } else {
      console.log('Logged in? Current URL:', page.url());
  }
});