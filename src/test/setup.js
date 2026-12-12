import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// Tests import describe/it/expect from 'vitest' explicitly (globals: false),
// so RTL cannot auto-cleanup on its own — do it here.
afterEach(() => {
  cleanup()
  localStorage.clear()
  document.documentElement.removeAttribute('data-bs-theme')
})

// jsdom has no matchMedia; provide a neutral default. useTheme tests replace
// it with a controllable stub per test.
if (!window.matchMedia) {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })
}
