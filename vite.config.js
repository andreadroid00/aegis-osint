import { defineConfig } from 'vite';
import { devApiPlugin } from './scripts/dev-api.js';

export default defineConfig({
  plugins: [devApiPlugin()],
  build: { target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 900 },
  test: { include: ['tests/**/*.test.js'], environment: 'node' }
});
