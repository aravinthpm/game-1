import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // '/' when the game owns its domain. Set BASE_PATH when it is served from a
  // subfolder (gaganlabs.co.in uses BASE_PATH=/games/3-sku/), so assets resolve
  // against that folder instead of the domain root.
  base: process.env.BASE_PATH || '/',
  plugins: [react(), tailwindcss()],
});
