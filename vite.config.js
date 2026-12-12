import { defineConfig } from 'vite';

// Production builds are served from https://<user>.github.io/3d-restaurant-creation/,
// so assets need that base path. Dev keeps the root path.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/3d-restaurant-creation/' : '/',
  build: { outDir: 'dist', target: 'es2020' },
}));
