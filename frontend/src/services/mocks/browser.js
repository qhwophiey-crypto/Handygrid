// Browser worker (dev only). Started from main.jsx behind a dynamic import
// when config.useMocks is true, so mocks never enter a production build.
import { setupWorker } from 'msw/browser'
import { handlers } from './handlers'
import { catalogHandlers } from './catalogHandlers'
import { paymentHandlers } from './paymentHandlers'

export const worker = setupWorker(...handlers, ...catalogHandlers, ...paymentHandlers)
