import { defineConfig } from 'vite';
import { devApiPlugin } from './scripts/dev-api.js';

export default defineConfig({
  plugins: [devApiPlugin()],
  build: { target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 900 },
  test: {
    include: ['tests/**/*.test.js'],
    environment: 'node',
    // coverage of the PURE functions only (src/lib and api/_lib), not of the whole app
    coverage: {
      provider: 'v8',
      include: ['src/lib/**/*.js', 'api/_lib/**/*.js'],
      exclude: ['src/lib/tween.js', 'src/lib/satellite-core.js'], // DOM-bound / plain re-export: not pure
      reporter: ['text', 'json-summary'],
      reportsDirectory: './coverage'
    }
  }
});
