// Vitest config — jsdom + RTL + MSW (node). See docs/frontend/decisions.md
// (ADR-005, ADR-006) and the react-testing skill's query-priority rules.
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    include: ['src/**/*.{test,spec}.{js,jsx}'],
    // tests import { describe, it, expect } from 'vitest' explicitly — no globals
    globals: false,
  },
})
