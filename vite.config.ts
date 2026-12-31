import { offlinePlugin } from './scripts/offline-plugin.mjs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/ronger-island/' : '/',
  plugins: [react(), tailwindcss(), offlinePlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Keep the shared engine core independently cacheable from WebGL and controls.
          if (id.endsWith('/three/build/three.core.js')) return 'three-core';
          if (id.endsWith('/three/build/three.module.js')) return 'three-webgl';
        },
      },
    },
  },
  server: {
    port: 5188,
    host: '0.0.0.0',
  },
});
