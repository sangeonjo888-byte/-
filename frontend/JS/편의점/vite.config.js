import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const configFolder = path.dirname(fileURLToPath(import.meta.url));
const projectFolder = path.resolve(configFolder, '..', '..');

export default defineConfig({
  root: path.join(projectFolder, 'HTML'),
  envDir: projectFolder,
  plugins: [react()],
  server: {
    fs: {
      allow: [projectFolder]
    }
  }
});
