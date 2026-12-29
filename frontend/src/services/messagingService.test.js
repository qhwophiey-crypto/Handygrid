import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'
import {
  getMessages,
  getMyConversations,
  getOrCreateBookingConversation,
  sendMessage,
} from './messagingService'

const server = setupServer()

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

describe('messagingService', () => {
  it('unwraps the conversations envelope', async () => {
    server.use(
      http.get('/api/v1/conversations/me', () =>
        HttpResponse.json({ success: true, data: [{ id: 7, unreadCount: 2 }] }),
      ),
    )

    await expect(getMyConversations()).resolves.toEqual([{ id: 7, unreadCount: 2 }])
  })

  it('sends trimmed message text to the conversation endpoint', async () => {
    let seen = null
    server.use(
      http.post('/api/v1/conversations/7/messages', async ({ request }) => {
        seen = await request.json()
        return HttpResponse.json({
          success: true,
          data: { id: 31, messageText: 'On my way' },
        })
      }),
    )

    await expect(sendMessage(7, '  On my way  ')).resolves.toMatchObject({
      id: 31,
      messageText: 'On my way',
    })
    expect(seen).toEqual({ messageText: 'On my way' })
  })

  it('returns a paginated message page and creates booking conversations', async () => {
    server.use(
      http.get('/api/v1/conversations/7/messages', ({ request }) => {
        expect(new URL(request.url).searchParams.get('page')).toBe('2')
        return HttpResponse.json({ success: true, data: { content: [] } })
      }),
      http.post('/api/v1/bookings/42/conversation', () =>
        HttpResponse.json({ success: true, data: { id: 7 } }),
      ),
    )

    await expect(getMessages(7, { page: 2 })).resolves.toEqual({ content: [] })
    await expect(getOrCreateBookingConversation(42)).resolves.toEqual({ id: 7 })
  })
})
