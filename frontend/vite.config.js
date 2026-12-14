// Vite config — see docs/frontend/decisions.md (ADR-001, ADR-005, ADR-006).
// Dev proxy: /api/v1 -> local Spring Boot (blueprint 3.4 base path).
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  css: {
    preprocessorOptions: {
      scss: {
        // dart-sass modern API (sass 1.108; no stable 3.x exists yet — ADR-001)
        api: 'modern',
        // Bootstrap 5.3.9's own source still emits these upstream; they are
        // known-safe for us and would otherwise bury real warnings in ~314
        // lines of noise. Remove when Bootstrap ships a modern-Sass release.
        silenceDeprecations: ['import', 'if-function', 'global-builtin', 'color-functions'],
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api/v1': {
        // Override with HANDYGRID_BACKEND_URL if port 8080 is taken on your
        // machine (e.g. Laragon): $env:HANDYGRID_BACKEND_URL="http://localhost:8081"
        target: process.env.HANDYGRID_BACKEND_URL || 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
  build: {
    rolldownOptions: {
      output: {
        // Vendor split so portal chunks stay small (grill Q28); customers never
        // download admin code. Rolldown takes the FUNCTION form of manualChunks.
        // Auth-route JS budget (<=150 KB gzip) is asserted against the app
        // chunk in the perf report (PR #9).
        manualChunks(id) {
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/')
          ) {
            return 'react-vendor'
          }
          return undefined
        },
      },
    },
  },
})
