import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('kfoodLanguage', 'ko');
    if (sessionStorage.getItem('kfoodLoggedIn') === null) sessionStorage.setItem('kfoodLoggedIn', 'false');
  });
});

for (const route of ['/encyclopedia', '/encyclopedia/rice', '/food-journal', '/food-journal?view=new', '/map', '/store-combos', '/menu-translation', '/food-encyclopedia', '/reviews', '/challenge', '/challenge?view=capture']) {
  test(`공통 디자인과 스크롤 영역: ${route}`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
      await page.setViewportSize(viewport);
      await page.goto(route);
      await expect(page.locator('.common-design-content')).toBeVisible();
      await expect(page.locator('.common-design-background')).toHaveCount(1);
      await expect(page.locator('.app-header .atlas-logo')).toBeVisible();
      const bounds = await page.evaluate(() => {
        const shell = document.querySelector('.common-design-page');
        const bg = shell.querySelector('.common-design-background').getBoundingClientRect();
        const main = shell.querySelector('.common-design-content').getBoundingClientRect();
        const nav = shell.querySelector('.bottom-nav').getBoundingClientRect();
        const brand = shell.querySelector('.app-header-brand').getBoundingClientRect();
        return { backgroundBottom: bg.bottom, landscapeTop: bg.bottom - bg.width * 280 / 1024, mainBottom: main.bottom, mainHeight: main.height, navTop: nav.top, navHeight: nav.height, logoLeft: brand.left, logoRight: brand.right, mainOverflow: shell.querySelector('.common-design-content').scrollWidth > main.width + 1 };
      });
      expect(bounds.backgroundBottom).toBeLessThan(bounds.navTop);
      expect(bounds.mainBottom).toBeLessThan(bounds.landscapeTop);
      expect(bounds.mainHeight).toBeGreaterThan(80);
      expect(bounds.navHeight).toBe(68);
      expect(bounds.logoLeft).toBeGreaterThanOrEqual(0);
      expect(bounds.logoRight).toBeLessThanOrEqual(viewport.width);
      expect(bounds.mainOverflow).toBe(false);
      await expect(page.locator('.bottom-nav button')).toHaveCount(5);
    }
    expect(errors).toEqual([]);
  });
}

test('도감 검색과 분류 전환', async ({ page }) => {
  await page.goto('/encyclopedia');
  await page.locator('.encyclopedia-home-grid a').first().click();
  await expect(page).toHaveURL(/encyclopedia\/rice/);
  await expect(page.locator('.encyclopedia-category-slider')).toBeVisible();
  await expect(page.locator('.rice-list-link').first()).toBeVisible();
});

test('지도 지역 선택과 메뉴판 사진 선택 기능 보존', async ({ page }) => {
  await page.goto('/map');
  await page.locator('.korea-map').waitFor();
  const region = page.locator('.korea-map [data-action="province"]').first();
  await region.click({ force: true });
  await expect(page.locator('.map-region-expansion.is-open')).toBeVisible();
  await page.goto('/menu-translation');
  await expect(page.locator('input[type="file"]').first()).toHaveAttribute('accept', /image/);
  await expect(page.getByRole('button', { name: '갤러리', exact: true })).toBeVisible();
});

test('회원 화면 레이아웃 및 비회원 인증 경로 유지', async ({ page }) => {
  await page.goto('/profile');
  await expect(page.getByText('Google 로그인', { exact: true }).first()).toBeVisible();
  await expect(page.locator('.common-design-background')).toHaveCount(1);
  // 계정 데이터 조회나 저장 없이 기존 UI 플래그 경로의 레이아웃만 확인합니다.
  await page.evaluate(() => sessionStorage.setItem('kfoodLoggedIn', 'true'));
  await page.goto('/profile/edit');
  await expect(page.locator('.common-design-content')).toBeVisible();
  await expect(page.locator('#accountNickname')).toBeVisible();
  const main = await page.locator('.common-design-content').boundingBox();
  const background = await page.locator('.common-design-background').boundingBox();
  expect(main.y + main.height).toBeLessThan(background.y + background.height - background.width * 280 / 1024);
});
