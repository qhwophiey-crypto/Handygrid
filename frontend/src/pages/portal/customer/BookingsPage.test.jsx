import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { server } from '../../../services/mocks/server'
import BookingsPage from './BookingsPage'

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 11,
      publicId: 'u-customer-11',
      firstName: 'Ama',
      lastName: 'Serwaa',
      email: 'ama@test.gh',
      roles: ['CUSTOMER'],
      accountStatus: 'ACTIVE',
    },
    status: 'authenticated',
  }),
}))

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
beforeEach(() => {
  server.use(http.get('/api/v1/payments/me', () => HttpResponse.json([])))
})
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

const pendingBooking = {
  id: 42,
  publicId: 'BK-42',
  bookingReference: 'HG-TKD-123456',
  customerId: 11,
  customerName: 'Ama Serwaa',
  providerId: 7,
  providerUserId: 21,
  providerDisplayName: 'Kwabena Repairs',
  serviceId: 12,
  serviceTitle: 'Deep Home Cleaning',
  bookingType: 'REQUEST',
  status: 'PENDING',
  scheduledStart: '2026-12-23T10:00:00',
  scheduledEnd: '2026-12-23T11:00:00',
  serviceAddressSnapshot: '12 Beach Road, Takoradi',
  serviceArea: 'Windy Ridge',
  serviceCity: 'Takoradi',
  quotedAmount: 120,
  finalAmount: null,
  currency: 'GHS',
  customerNotes: 'Gate code 4321',
  request: { customerMessage: 'Please bring supplies', providerResponse: null },
  createdAt: '2026-12-22T10:00:00',
  updatedAt: '2026-12-22T10:00:00',
}

const completedBooking = {
  ...pendingBooking,
  id: 43,
  bookingReference: 'HG-TKD-654321',
  status: 'COMPLETED',
  completedAt: '2026-12-22T12:00:00',
}

function stubBookings(list) {
  server.use(http.get('/api/v1/bookings/me', () => HttpResponse.json(list)))
}

function renderPage() {
  return render(
    <MemoryRouter>
      <BookingsPage />
    </MemoryRouter>,
  )
}

describe('customer bookings page', () => {
  it('renders bookings from the API (no demo data)', async () => {
    stubBookings([pendingBooking])
    renderPage()

    expect(await screen.findByText('Deep Home Cleaning')).toBeInTheDocument()
    expect(screen.getByText('HG-TKD-123456')).toBeInTheDocument()
    expect(screen.getByText('Kwabena Repairs')).toBeInTheDocument()
  })

  it('shows the honest empty state', async () => {
    stubBookings([])
    renderPage()

    expect(await screen.findByText(/No bookings match your current filter/)).toBeInTheDocument()
  })

  it('shows a load error without demo fallbacks', async () => {
    server.use(
      http.get('/api/v1/bookings/me', () =>
        HttpResponse.json({ code: 'HTTP_500', detail: 'boom' }, { status: 500 }),
      ),
    )
    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent(/boom/i)
  })

  it('cancels a pending booking with a reason', async () => {
    stubBookings([pendingBooking])
    let seenBody
    server.use(
      http.post('/api/v1/bookings/:bookingId/cancel', async ({ request, params }) => {
        seenBody = await request.json()
        expect(params.bookingId).toBe('42')
        return HttpResponse.json({
          ...pendingBooking,
          status: 'CANCELLED',
          cancellationReason: 'Customer travelling',
        })
      }),
    )
    window.prompt = vi.fn(() => 'Customer travelling')

    renderPage()
    await screen.findByText('Deep Home Cleaning')
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    await waitFor(() => expect(seenBody).toEqual({ reason: 'Customer travelling' }))
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument(),
    )
  })

  it('offers review for completed bookings and opens the review section', async () => {
    stubBookings([completedBooking])
    server.use(
      http.get('/api/v1/providers/:providerId/rating-summary', () =>
        HttpResponse.json({ averageRating: 5, totalReviews: 1 }),
      ),
      http.get('/api/v1/providers/:providerId/reviews', () =>
        HttpResponse.json({ items: [], total: 0, page: 0, pageSize: 20 }),
      ),
    )

    renderPage()
    await screen.findByText('Deep Home Cleaning')
    await userEvent.click(screen.getByRole('button', { name: 'Review' }))

    expect(await screen.findByText(/No verified reviews yet/)).toBeInTheDocument()
  })
})