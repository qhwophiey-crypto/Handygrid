// Node server for Vitest: network-level mocking with the same handlers the
// browser worker uses. Tests set onUnhandledRequest to 'error' so any
// unmocked request fails loudly instead of passing silently.
import { setupServer } from 'msw/node'
import { handlers } from './handlers'
import { catalogHandlers } from './catalogHandlers'

export const server = setupServer(...handlers, ...catalogHandlers)
