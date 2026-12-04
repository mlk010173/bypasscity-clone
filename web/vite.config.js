import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
  esbuild: { jsx: 'automatic', jsxImportSource: 'react' },
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': { target: 'http://localhost:8787', changeOrigin: true },
      '/openapi.json': { target: 'http://localhost:8787', changeOrigin: true }
    }
  },
  build: { outDir: 'dist', chunkSizeWarningLimit: 900 }
});
