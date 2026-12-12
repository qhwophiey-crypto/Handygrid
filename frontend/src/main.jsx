import { Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import './styles/index.scss'
import './styles/custom.css'
// Bootstrap Icons (the `Icon` component renders `<i class="bi bi-*">`; the
// font ships its own @font-face + glyph map).
import 'bootstrap-icons/font/bootstrap-icons.css'
import { config } from './app/config'
import { router } from './routes'
import SessionSplash from './features/auth/SessionSplash'

/**
 * Mount the app, starting MSW first when mocks are on. The guard must read
 * `import.meta.env.DEV` INLINE (not through config) so Vite's define plugin
 * replaces it with `false` in production builds and eliminates the dynamic
 * import — verified: no msw chunk appears in dist/ (ADR-005).
 */
async function start() {
  if (import.meta.env.DEV && config.useMocks) {
    const { worker } = await import('./services/mocks/browser')
    await worker.start({
      // warn (not error) in dev: unmocked endpoints pass through to the dev
      // proxy so other developers' calls still work while mocks land.
      onUnhandledRequest: 'warn',
    })
  }
  createRoot(document.getElementById('root')).render(
    <Suspense fallback={<SessionSplash label="Loading…" />}>
      <RouterProvider router={router} />
    </Suspense>
  )
}

start()
