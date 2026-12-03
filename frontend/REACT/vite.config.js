import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const resolveModule = createRequire(import.meta.url).resolve;
const configFolder = path.dirname(fileURLToPath(import.meta.url));
const projectFolder = path.resolve(configFolder, '..');

const appRoutes = new Set([
  '/', '/challenge', '/challenge/records', '/food-finder', '/menu-translation', '/encyclopedia', '/food-encyclopedia',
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

const backend = process.env.KFOOD_BACKEND_URL || 'http://127.0.0.1:8000';
const proxy = Object.fromEntries(['/api', '/media'].map(prefix => [
  prefix, { target: backend, changeOrigin: true }
]));

export default defineConfig({
  root: projectFolder,
  envDir: projectFolder,
  plugins: [react({ jsxImportSource: '@kfood/i18n' }), htmlEntryRoute, localTranslationRuntime],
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
