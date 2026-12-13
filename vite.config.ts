import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' deixa o build funcionar em qualquer pasta (Vercel, Netlify, GitHub Pages ou o link do Claude).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1500 },
  server: { port: 5173, host: '127.0.0.1' }
});
