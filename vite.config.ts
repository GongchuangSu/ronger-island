import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/ronger-island/' : '/',
  plugins: [react(), tailwindcss()],
  server: {
    port: 5188,
    host: '0.0.0.0',
  },
});
