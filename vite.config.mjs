import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { serviceWorkerPlugin } from './build-tools/serviceWorkerPlugin.mjs';

// The Firebase API key only accepts localhost:3000, so never fall back to another port
const server = { port: 3000, strictPort: true };

export default defineConfig({
  // Same prefix as before the Vite migration: .env and Netlify keep their variable names
  envPrefix: 'REACT_APP_',
  plugins: [react(), serviceWorkerPlugin()],
  resolve: {
    alias: [
      {
        find: /^leaflet-draw$/,
        replacement: fileURLToPath(new URL('./src/utils/leafletDrawEntry.js', import.meta.url)),
      },
    ],
  },
  optimizeDeps: {
    include: ['leaflet', 'leaflet-draw/dist/leaflet.draw.js', 'react-leaflet-draw'],
  },
  server,
  preview: server,
  build: {
    outDir: 'build',
    sourcemap: false,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['src/**/*.test.{js,jsx}'],
    setupFiles: './src/setupTests.js',
  },
});
