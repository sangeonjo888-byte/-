import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const resolveModule = createRequire(import.meta.url).resolve;
const configFolder = path.dirname(fileURLToPath(import.meta.url));
const projectFolder = path.resolve(configFolder, '..');

const appRoutes = new Set([
  '/', '/challenge', '/challenge/records', '/food-finder', '/food-journal', '/menu-translation', '/encyclopedia', '/food-encyclopedia',
  '/profile', '/profile/edit', '/store-combos', '/map', '/reviews'
]);

const legacyRoutes = new Map([
  ['/HTML/로딩_시작_홈/index.html', '/'],
  ['/HTML/음식찾기/food-finder.html', '/food-finder'],
  ['/HTML/프로필/profile.html', '/profile'],
  ['/HTML/편의점/index.html', '/store-combos']
].map(([entry, route]) => [encodeURI(entry), route]));

function useAppEntries(server) {
  server.middlewares.use((request, response, next) => {
    const url = new URL(request.url || '/', 'http://localhost');
    const routePath = url.pathname;
    const suffix = url.search;
    const destination = legacyRoutes.get(routePath);
    if (destination) {
      response.writeHead(302, { Location: destination + suffix });
      response.end();
      return;
    }
    if (appRoutes.has(routePath) || /^\/encyclopedia\/[^/]+\/?$/.test(routePath)) {
      request.url = '/HTML/index.html' + suffix;
    }
    next();
  });
}

const htmlEntryRoute = {
  name: 'html-entry-route',
  configureServer: useAppEntries,
  configurePreviewServer: useAppEntries
};

const localTranslationRuntime = {
  name: 'local-translation-runtime',
  configResolved(config) {
    config.optimizeDeps.include = (config.optimizeDeps.include || [])
      .filter(name => !name.startsWith('@kfood/i18n/'));
  }
};

const localEnvironment = loadEnv('development', projectFolder, 'KFOOD_');
const configuredBackend = process.env.KFOOD_BACKEND_URL || localEnvironment.KFOOD_BACKEND_URL;
const localBackend = 'http://127.0.0.1:8000';
// Give each distributable build a fresh guide preference namespace so an older
// copy's "don't show again" choice cannot suppress onboarding in a new ZIP.
const guideReleaseId = process.env.VITE_GUIDE_RELEASE_ID || new Date().toISOString();
function backendProxy(target, mediaTarget = target) {
  const proxyOptions = proxyTarget => ({
    target: proxyTarget, changeOrigin: true,
    headers: { 'ngrok-skip-browser-warning': '1' }
  });
  return {
    '/api': proxyOptions(target),
    '/media': proxyOptions(mediaTarget)
  };
}

const proxy = backendProxy(configuredBackend || localBackend);
const mobileBackendRoute = {
  name: 'dishcovery-mobile-backend',
  configureServer(server) {
    // 팀 실행 배치의 모바일 포트만 공용 서버를 기본값으로 사용합니다.
    if (!configuredBackend && server.config.server.port === 5175) {
      // 이 프로젝트에서 시작한 프론트는 같은 프로젝트의 DB 연결 백엔드로 요청합니다.
      server.config.server.proxy = backendProxy(configuredBackend || localBackend);
    }
  }
};

export default defineConfig({
  root: projectFolder,
  envDir: projectFolder,
  define: {
    __KFOOD_GUIDE_RELEASE_ID__: JSON.stringify(guideReleaseId)
  },
  plugins: [react({ jsxImportSource: '@kfood/i18n' }), mobileBackendRoute, htmlEntryRoute, localTranslationRuntime],
  optimizeDeps: {
    exclude: ['@kfood/i18n/jsx-runtime', '@kfood/i18n/jsx-dev-runtime']
  },
  preview: { proxy },
  server: {
    proxy,
    fs: {
      allow: [projectFolder]
    }
  },
  resolve: {
    alias: [
      { find: /^react$/, replacement: resolveModule('react') },
      { find: /^react-dom$/, replacement: resolveModule('react-dom') },
      { find: /^react-dom\/client$/, replacement: resolveModule('react-dom/client') },
      { find: '@kfood/i18n/jsx-runtime', replacement: path.join(configFolder, '공통/i18n/jsx-runtime.js') },
      { find: '@kfood/i18n/jsx-dev-runtime', replacement: path.join(configFolder, '공통/i18n/jsx-dev-runtime.js') }
    ]
  },
  build: {
    rolldownOptions: {
      input: path.join(projectFolder, 'HTML', 'index.html'),
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /node_modules[\\/](?:react|react-dom|react-router|react-router-dom)(?:[\\/]|$)/
            }
          ]
        }
      }
    }
  }
});
