import { test, expect } from '@playwright/test';

test('create dummy account', async ({ page }) => {
  await page.goto('https://tarbiyatul-quran.pages.dev');
  await page.waitForLoadState('networkidle');
  
  // Find element with placeholder or text
  const emailInput = page.locator('input[placeholder*="email" i], input[type="email"]');
  const count = await emailInput.count();
  console.log('Email inputs:', count);
  
  if (count === 0) {
      const allInputs = await page.locator('input').evaluateAll(els => els.map(el => el.outerHTML));
      console.log('All inputs:', allInputs);
  }
});