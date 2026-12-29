import { test } from '@playwright/test';

test('Auto Login dan Cek Error 500', async ({ page }) => {
  const errors = [];
  page.on('response', response => {
    if (response.status() >= 500) {
      errors.push(`Status ${response.status()} on ${response.url()}`);
    }
  });

  console.log('Membuka situs...');
  await page.goto('https://tarbiyatul-quran.pages.dev');
  
  console.log('Mengisi form login...');
  await page.fill('input[type="email"], input[name="email"], #email, #login-email', 'pitoedien@gmail.com');
  await page.fill('input[type="password"], input[name="password"], #password, #login-password', 'pitoedien');
  
  const submitBtn = page.locator('button[type="submit"], button:has-text("Login"), button:has-text("Masuk")').first();
  await submitBtn.click();
  
  await page.waitForTimeout(5000);
  
  console.log('Mengambil screenshot hasil login...');
  await page.screenshot({ path: 'login-result-auto.png', fullPage: true });
  
  console.log('Daftar Error 500:', errors);
});
