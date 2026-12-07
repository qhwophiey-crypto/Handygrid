/**
 * Owner: Member 2 (Design System) & Member 1 (Integration)
 * Purpose: Vite configuration for the HandyGrid React (JavaScript) frontend.
 */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
    open: false,
  },
  preview: {
    port: 4173,
  },
});
