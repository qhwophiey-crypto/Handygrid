import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import NotificationCenter from './NotificationCenter'
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/notificationService'

vi.mock('../../services/notificationService', () => ({
  fetchNotifications: vi.fn(),
  markAllNotificationsRead: vi.fn(),
  markNotificationRead: vi.fn(),
}))

const NOTIFICATIONS = [
  {
    id: 1,
    type: 'BOOKING_ACCEPTED',
    title: 'Booking confirmed',
    message: 'Ama accepted your request.',
    payload: '{"bookingId":42,"providerName":"Ama"}',
    read: false,
    createdAt: '2026-12-23T10:00:00',
  },
  {
    id: 2,
    type: 'BOOKING_COMPLETED',
    title: 'Booking completed',
    message: 'Your job is done.',
    payload: null,
    read: true,
    createdAt: '2026-12-22T10:00:00',
  },
]

describe('NotificationCenter', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    fetchNotifications.mockResolvedValue({
      items: NOTIFICATIONS,
      page: 0,
      size: 20,
      totalElements: 2,
      totalPages: 1,
      unreadCount: 1,
    })
    markNotificationRead.mockResolvedValue({ read: true })
    markAllNotificationsRead.mockResolvedValue({ updated: 1 })
  })

  it('lists notifications, expands payload details and marks an item read', async () => {
    const user = userEvent.setup()
    render(<NotificationCenter />)

    expect(await screen.findByText('Booking confirmed')).toBeInTheDocument()
    expect(screen.getByText('1 unread')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /view details/i }))
    expect(screen.getByText('provider name')).toBeInTheDocument()
    expect(screen.getByText('Ama')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /mark Booking confirmed as read/i }))
    await waitFor(() => expect(markNotificationRead).toHaveBeenCalledWith(1))
    await waitFor(() => expect(screen.getByText('0 unread')).toBeInTheDocument())
  })

  it('filters unread notifications and marks all as read', async () => {
    const user = userEvent.setup()
    render(<NotificationCenter />)

    expect(await screen.findByText('Booking confirmed')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: /unread/i }))
    expect(screen.queryByText('Booking completed')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /mark all read/i }))
    await waitFor(() => expect(markAllNotificationsRead).toHaveBeenCalled())
    expect(screen.getByText('All notifications marked as read.')).toBeInTheDocument()
  })

  it('shows a retry state when loading fails', async () => {
    const user = userEvent.setup()
    fetchNotifications.mockRejectedValueOnce(new Error('Network unavailable'))
    render(<NotificationCenter />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Network unavailable')
    fetchNotifications.mockResolvedValue({
      items: [],
      page: 0,
      size: 20,
      totalElements: 0,
      totalPages: 0,
      unreadCount: 0,
    })
    await user.click(screen.getByRole('button', { name: /try again/i }))
    expect(await screen.findByText('Nothing here yet')).toBeInTheDocument()
  })
})
