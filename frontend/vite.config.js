import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react()],

  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },

  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,

    watch: {
      usePolling: true,
      interval: 300,
    },

    hmr: {
      host: 'localhost',
      clientPort: 5173,
    },

    proxy: {
      '/api': {
        target: 'http://backend:8090',
        changeOrigin: true,
      },

      '/uploads': {
        target: 'http://backend:8090',
        changeOrigin: true,
      },
    },
  },
});
