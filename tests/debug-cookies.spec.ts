import { test, expect } from '@playwright/test';

test('create dummy account', async ({ page, context }) => {
  await page.goto('https://tarbiyatul-quran.pages.dev');
  
  // Debug cookies
  const cookies = await context.cookies();
  console.log('Cookies before:', cookies);
  
  await page.fill('#login-email', 'pitoedien@gmail.com');
  await page.fill('#login-password', 'pitoedien');
  await page.click('button[type="submit"]');
  
  await page.waitForTimeout(5000);
  
  const cookiesAfter = await context.cookies();
  console.log('Cookies after:', cookiesAfter);
  
  console.log('Current URL:', page.url());
});