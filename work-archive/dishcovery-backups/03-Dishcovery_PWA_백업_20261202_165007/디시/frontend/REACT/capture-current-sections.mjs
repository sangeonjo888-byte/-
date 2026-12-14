import { chromium } from '@playwright/test';
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 1200 }, deviceScaleFactor: 1 });
await page.addInitScript(() => localStorage.setItem('kfoodLanguage', 'ko'));
await page.goto('http://127.0.0.1:5181/store-combos', { waitUntil: 'networkidle', timeout: 20000 });
await page.getByRole('button', { name: /전체 꿀조합/ }).click();
const all = page.locator('.store-home-recommendations[aria-label="전체 꿀조합"]');
const firstRecipe = all.locator('details[data-combination-id="1"]');
await firstRecipe.waitFor({ timeout: 10000 });
await firstRecipe.locator('summary').click();
await page.locator('main.challenge-empty').evaluate(el => { el.scrollTop = 320; });
await page.waitForTimeout(300);
await page.screenshot({ path: 'C:/Users/smhrd/AppData/Local/Temp/current-result-sections-fixed.png' });
console.log('captured current result sections');
await browser.close();




