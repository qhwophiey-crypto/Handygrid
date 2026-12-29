import { apiClient } from './apiClient'

/**
 * In-app notification API (HG-62 / HG-63 / HG-65).
 * All responses use the standard `{ success, message, data }` envelope.
 */

/** GET /notifications?page=&size= */
export async function fetchNotifications({ page = 0, size = 20, signal } = {}) {
  const { data } = await apiClient.get('/notifications', {
    params: { page, size },
    signal,
  })
  return data?.data ?? { items: [], page: 0, size, totalElements: 0, totalPages: 0, unreadCount: 0 }
}

/** GET /notifications/unread-count */
export async function fetchUnreadCount({ signal } = {}) {
  const { data } = await apiClient.get('/notifications/unread-count', { signal })
  return Number(data?.data?.unreadCount ?? 0)
}

/** PATCH /notifications/{id}/read */
export async function markNotificationRead(id) {
  const { data } = await apiClient.patch(`/notifications/${id}/read`)
  return data?.data
}

/** PATCH /notifications/read-all */
export async function markAllNotificationsRead() {
  const { data } = await apiClient.patch('/notifications/read-all')
  return data?.data ?? { updated: 0 }
}
