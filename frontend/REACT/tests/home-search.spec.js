import { test, expect } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const folder = path.dirname(fileURLToPath(import.meta.url));
const foodPhoto = path.resolve(folder, '../../assets/food-finder-guide/bibimbap.png');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('kfoodLanguage', 'ko');
    sessionStorage.setItem('kfoodLoggedIn', 'false');
  });
  await page.goto('/?return=home');
  await expect(page.locator('.home-photo-upload')).toBeVisible();
});

test('빈 검색 방지와 하단 사진 메뉴의 키보드 접근', async ({ page }) => {
  await expect(page.locator('.home-finder-submit')).toBeDisabled();
  await expect(page.locator('.atlas-intro, .atlas-progress-card, .atlas-recommendations')).toHaveCount(0);
  await page.locator('.home-photo-empty').click();
  const sheet = page.locator('.home-photo-sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('button', { name: '사진 촬영', exact: true })).toBeVisible();
  await expect(sheet.getByRole('button', { name: '갤러리에서 선택', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).not.toBeVisible();
  await expect(page.locator('.home-photo-empty')).toBeFocused();
  await page.locator('#foodDescription').fill('두부가 들어 있는 국물');
  await page.locator('#foodDescription').press('Enter');
  await expect(page.locator('#foodDescription')).toHaveValue('두부가 들어 있는 국물\n');
  await expect(page).toHaveURL(/return=home/);
});

test('사진 등록·미리보기·변경·삭제와 자동 검색 방지', async ({ page }) => {
  let searches = 0;
  page.on('request', request => { if (new URL(request.url()).pathname === '/api/searches') searches += 1; });
  const before = await page.locator('.home-photo-upload').boundingBox();
  await page.locator('.home-photo-empty').click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: '갤러리에서 선택', exact: true }).click();
  await (await chooser).setFiles(foodPhoto);
  await expect(page.locator('.home-photo-preview')).toBeVisible();
  await expect(page.locator('.home-finder-submit')).toBeEnabled();
  expect(searches).toBe(0);
  expect((await page.locator('.home-photo-upload').boundingBox()).height).toBe(before.height);
  expect(await page.locator('.home-photo-preview').evaluate(image => getComputedStyle(image).objectFit)).toBe('contain');
  const originalPreview = await page.locator('.home-photo-preview').getAttribute('src');
  await page.getByRole('button', { name: '사진 바꾸기', exact: true }).click();
  await expect(page.locator('.home-photo-sheet')).toBeVisible();
  const replacementChooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: '갤러리에서 선택', exact: true }).click();
  await (await replacementChooser).setFiles(path.resolve(folder, '../../assets/food-finder-guide/doenjang-jjigae.jpg'));
  await expect(page.locator('.home-photo-preview')).not.toHaveAttribute('src', originalPreview);
  await page.getByRole('button', { name: '사진 바꾸기', exact: true }).click();
  await page.getByRole('button', { name: '취소', exact: true }).click();
  await expect(page.locator('.home-photo-preview')).toBeVisible();
  await page.getByRole('button', { name: '사진 제거', exact: true }).click();
  await expect(page.locator('.home-photo-empty')).toBeVisible();
  await expect(page.locator('.home-finder-submit')).toBeDisabled();
});

test('카메라 영상 촬영과 브라우저 미지원 시 파일 선택', async ({ page }) => {
  await page.locator('.home-photo-empty').click();
  await page.getByRole('button', { name: '사진 촬영', exact: true }).click();
  await expect(page.getByRole('button', { name: '사진 찍기', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: '사진 찍기', exact: true }).click();
  await expect(page.locator('.home-photo-preview')).toBeVisible();
  await page.getByRole('button', { name: '사진 제거', exact: true }).click();
  await page.evaluate(() => Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true }));
  await page.locator('.home-photo-empty').click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: '사진 촬영', exact: true }).click();
  await (await chooser).setFiles(foodPhoto);
  await expect(page.locator('.home-photo-preview')).toBeVisible();
});

for (const mode of ['description', 'photo', 'both']) {
  test(`실제 API로 ${mode} 검색 후 후보 화면 이동`, async ({ page }) => {
    if (mode !== 'description') {
      await page.locator('.home-photo-upload input').setInputFiles(foodPhoto);
      await expect(page.locator('.home-photo-preview')).toBeVisible();
    }
    if (mode !== 'photo') await page.locator('#foodDescription').fill('rice with vegetables and red pepper paste');
    const responsePromise = page.waitForResponse(response =>
      new URL(response.url()).pathname === '/api/searches' && response.request().method() === 'POST', { timeout: 150000 });
    await page.locator('.home-finder-submit').click();
    const response = await responsePromise;
    expect(response.status()).toBe(201);
    const data = await response.json();
    expect(data.candidates.length).toBeGreaterThan(0);
    await expect(page).toHaveURL(/food-finder\?from=home&start=candidates/);
    await expect(page.locator('.match-list button').first()).toBeVisible();
  });
}

test('검색 통신 실패 시 오류 표시와 입력 보존', async ({ page }) => {
  await page.locator('#foodDescription').fill('noodles with black bean sauce');
  // 앱 모듈은 정상 제공하고 검색 서버의 연결 실패만 재현합니다.
  await page.route('**/api/searches', route => route.abort('connectionrefused'));
  await page.locator('.home-finder-submit').click();
  await expect(page).toHaveURL(/food-finder/);
  await expect(page.locator('.finder-retry-button').first()).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('kfoodSearchDraft'))).toBe('noodles with black bean sauce');
  await page.unroute('**/api/searches');
  await page.goto('/?return=home');
  await expect(page.locator('#foodDescription')).toHaveValue('noodles with black bean sauce');
});

test('메뉴판 번역·프로필·기존 하단 5개 탭 연결', async ({ page }) => {
  await page.locator('.home-menu-translation').click();
  await expect(page).toHaveURL(/menu-translation/);
  await page.goto('/?return=home');
  await page.getByRole('button', { name: '프로필 메뉴 열기', exact: true }).click();
  await expect(page.locator('.account-drawer.is-open')).toBeVisible();
  for (const [label, route] of [['도감', '/encyclopedia'], ['기록', '/food-journal'], ['홈', '/'], ['편의점', '/store-combos'], ['지도', '/map']]) {
    await page.goto('/?return=home');
    await page.locator('.bottom-nav').getByRole('button', { name: label, exact: true }).click();
    expect(new URL(page.url()).pathname).toBe(route);
  }
});

test('작은 화면·태블릿과 키보드로 줄어든 화면에서 검색 버튼 접근', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  for (const viewport of [{ width: 320, height: 568 }, { width: 360, height: 640 }, { width: 390, height: 844 }, { width: 430, height: 932 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/?return=home');
    await expect(page.locator('.home-photo-empty')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('.home-finder-submit').scrollIntoViewIfNeeded();
    const button = await page.locator('.home-finder-submit').boundingBox();
    const nav = await page.locator('.bottom-nav').boundingBox();
    expect(button.y + button.height).toBeLessThanOrEqual(nav.y);
  }
  await page.setViewportSize({ width: 390, height: 480 });
  await page.locator('#foodDescription').focus();
  await page.locator('.home-finder-submit').scrollIntoViewIfNeeded();
  const button = await page.locator('.home-finder-submit').boundingBox();
  expect(button.y + button.height).toBeLessThanOrEqual(480);
  expect(errors).toEqual([]);
});

test('공통 원본 이미지·장식 중복 제거·풍경 보호와 내비게이션 분리', async ({ page }) => {
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 430, height: 932 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/?return=home');
    await expect(page.locator('.common-design-background')).toHaveCount(1);
    await expect(page.locator('.atlas-frame, .atlas-ribbon, .atlas-landscape')).toHaveCount(0);
    const geometry = await page.evaluate(() => {
      const shell = document.querySelector('.common-design-layout');
      const background = shell.querySelector('.common-design-background');
      const content = shell.querySelector('.common-design-content');
      const nav = shell.querySelector('.bottom-nav');
      const style = getComputedStyle(background);
      const rect = background.getBoundingClientRect();
      return {
        source: style.borderImageSource,
        slices: style.borderImageSlice,
        pointerEvents: style.pointerEvents,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
        landscapeTop: rect.bottom - rect.width * 280 / 1024,
        contentBottom: content.getBoundingClientRect().bottom,
        navTop: nav.getBoundingClientRect().top,
        oldTexture: getComputedStyle(shell, '::before').content
      };
    });
    expect(geometry.source).toContain('common-background');
    expect(geometry.slices).toBe('180 40 280 fill');
    expect(geometry.pointerEvents).toBe('none');
    expect(geometry.oldTexture).toBe('none');
    expect(geometry.top).toBeGreaterThanOrEqual(0);
    expect(geometry.right).toBeLessThanOrEqual(viewport.width);
    expect(geometry.bottom).toBeLessThan(geometry.navTop);
    expect(geometry.contentBottom).toBeLessThan(geometry.landscapeTop);
    await page.locator('.home-menu-translation').scrollIntoViewIfNeeded();
    const card = await page.locator('.home-menu-translation').boundingBox();
    expect(card.y + card.height).toBeLessThanOrEqual(geometry.contentBottom + 1);
  }
  await page.goto('/encyclopedia');
  await expect(page.locator('.common-design-background')).toHaveCount(1);
});
