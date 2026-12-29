import { test, expect } from '@playwright/test';

test('debug login', async ({ page }) => {
  await page.goto('https://tarbiyatul-quran.pages.dev');
  await page.waitForLoadState('networkidle');
  
  // Inspect the body carefully
  const body = await page.locator('body').innerHTML();
  console.log('Body HTML:', body);
});