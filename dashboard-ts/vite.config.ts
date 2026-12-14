import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Served by the single HandyGrid service under /dashboard (see root Dockerfile).
  base: '/dashboard/',
  plugins: [react()],
  define: {
    global: 'globalThis',
  },
})
