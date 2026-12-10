import { defineConfig } from '@playwright/test';

// 기존 예제 테스트와 분리하여 실제 홈 화면과 연결된 API를 검사합니다.
export default defineConfig({
  testDir: './tests',
  testMatch: ['home-search.spec.js', 'common-pages.spec.js'],
  timeout: 180000,
  expect: { timeout: 15000 },
  workers: 1,
  reporter: 'list',
  outputDir: '../../.tools/home-ui-test-results',
  use: {
    baseURL: 'http://127.0.0.1:15175',
    browserName: 'chromium',
    channel: 'chrome',
    viewport: { width: 390, height: 844 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 15175 --strictPort',
    url: 'http://127.0.0.1:15175',
    reuseExistingServer: true,
    timeout: 30000
  }
});
