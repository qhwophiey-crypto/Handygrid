import { apiClient, apiGet } from './apiClient'

const BASE = '/conversations'

/**
 * Unwrap the standard backend ApiResponse envelope.
 */
function unwrap(response) {
  if (!response?.success) {
    throw new Error(response?.message || 'Messaging request failed.')
  }

  return response.data
}

/**
 * Get all conversations belonging to the authenticated user.
 */
export async function getMyConversations({ signal } = {}) {
  const response = await apiGet(`${BASE}/me`, { signal })
  return unwrap(response)
}

/**
 * Get conversation details.
 */
export async function getConversation(conversationId, { signal } = {}) {
  if (!conversationId) throw new Error('Conversation ID is required.')

  const response = await apiGet(`${BASE}/${conversationId}`, { signal })
  return unwrap(response)
}

/**
 * Get paginated conversation messages.
 */
export async function getMessages(
  conversationId,
  { page = 0, size = 20, signal } = {},
) {
  if (!conversationId) throw new Error('Conversation ID is required.')

  const response = await apiGet(
    `${BASE}/${conversationId}/messages?page=${page}&size=${size}`,
    { signal },
  )

  return unwrap(response)
}

/**
 * Send a message to a conversation.
 */
export async function sendMessage(conversationId, messageText) {
  if (!conversationId) throw new Error('Conversation ID is required.')

  const cleanText = String(messageText ?? '').trim()
  if (!cleanText) throw new Error('Message cannot be empty.')

  const response = await apiClient.post(
    `${BASE}/${conversationId}/messages`,
    { messageText: cleanText },
  )

  return unwrap(response.data)
}

/**
 * Mark a conversation as read.
 */
export async function markConversationRead(conversationId) {
  if (!conversationId) throw new Error('Conversation ID is required.')

  const response = await apiClient.post(
    `${BASE}/${conversationId}/read`,
  )

  return unwrap(response.data)
}

/**
 * Get unread message count.
 */
export async function getUnreadCount(conversationId, { signal } = {}) {
  if (!conversationId) throw new Error('Conversation ID is required.')

  const response = await apiGet(
    `${BASE}/${conversationId}/unread-count`,
    { signal },
  )

  return unwrap(response)
}

/**
 * Get or create the conversation associated with a booking.
 */
export async function getOrCreateBookingConversation(bookingId) {
  if (!bookingId) throw new Error('Booking ID is required.')

  const response = await apiClient.post(
    `/bookings/${bookingId}/conversation`,
  )

  return unwrap(response.data)
}

export const messagingService = {
  getMyConversations,
  getConversation,
  getMessages,
  sendMessage,
  markConversationRead,
  getUnreadCount,
  getOrCreateBookingConversation,
}
