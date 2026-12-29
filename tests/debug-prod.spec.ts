import { test, expect } from '@playwright/test';

test('debug production build deploy', async ({ page }) => {
  const consoleMessages: string[] = [];
  page.on('console', msg => {
    console.log(`BROWSER [${msg.type()}]`, msg.text());
    consoleMessages.push(msg.text());
  });

  page.on('pageerror', err => {
    console.log('BROWSER ERROR:', err.message);
  });

  await page.goto('https://1bfb16af.tarbiyatul-quran.pages.dev');
  await page.waitForLoadState('networkidle');
  
  // Ambil screenshot untuk visual QA
  await page.screenshot({ path: 'test-results/prod-deploy-check.png', fullPage: true });

  // Cek apakah #root terisi komponen
  const rootContent = await page.locator('#root').innerHTML();
  console.log('Root HTML length:', rootContent.length);
  
  expect(rootContent.length).toBeGreaterThan(0);
});
