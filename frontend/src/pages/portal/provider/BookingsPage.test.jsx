import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { server } from '../../../services/mocks/server'
import BookingsPage from './BookingsPage'

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 21,
      publicId: 'u-provider-21',
      firstName: 'Kwabena',
      lastName: 'Owusu',
      email: 'kwabena@test.gh',
      roles: ['PROVIDER'],
      accountStatus: 'ACTIVE',
    },
    status: 'authenticated',
  }),
}))

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

const pendingBooking = {
  id: 42,
  bookingReference: 'HG-TKD-123456',
  publicId: 'BK-42',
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
  serviceArea: 'Windy Ridge',
  serviceCity: 'Takoradi',
  quotedAmount: 120,
  finalAmount: null,
  currency: 'GHS',
  customerNotes: 'Gate code 4321',
  request: { customerMessage: 'Please bring supplies', providerResponse: null },
}

const confirmedBooking = { ...pendingBooking, id: 43, status: 'CONFIRMED', bookingReference: 'HG-TKD-654321' }
const inProgressBooking = { ...pendingBooking, id: 44, status: 'IN_PROGRESS', bookingReference: 'HG-TKD-999999' }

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

describe('provider bookings page', () => {
  it('renders real bookings (no sample data)', async () => {
    stubBookings([pendingBooking])
    renderPage()

    expect(await screen.findByText('Deep Home Cleaning')).toBeInTheDocument()
    expect(screen.getByText('Ama Serwaa')).toBeInTheDocument()
    expect(screen.queryByText(/customerPhone/i)).not.toBeInTheDocument()
  })

  it('accepts a pending booking via the API', async () => {
    stubBookings([pendingBooking])
    let acceptedId
    server.use(
      http.post('/api/v1/bookings/:bookingId/accept', ({ params }) => {
        acceptedId = params.bookingId
        return HttpResponse.json({ ...pendingBooking, status: 'CONFIRMED' })
      }),
    )

    renderPage()
    await screen.findByText('Deep Home Cleaning')
    await userEvent.click(screen.getByRole('button', { name: 'Accept' }))

    await waitFor(() => expect(acceptedId).toBe('42'))
    expect(await screen.findByRole('button', { name: 'Start job' })).toBeInTheDocument()
  })

  it('starts and completes a confirmed/in-progress booking', async () => {
    stubBookings([confirmedBooking, inProgressBooking])
    server.use(
      http.post('/api/v1/bookings/:bookingId/start', () =>
        HttpResponse.json({ ...confirmedBooking, status: 'IN_PROGRESS' }),
      ),
      http.post('/api/v1/bookings/:bookingId/complete', () =>
        HttpResponse.json({ ...inProgressBooking, status: 'COMPLETED' }),
      ),
    )

    renderPage()
    await screen.findAllByText('Deep Home Cleaning')
    const startButtons = screen.getAllByRole('button', { name: 'Start job' })
    await userEvent.click(startButtons[0])
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Start job' })).not.toBeInTheDocument(),
    )

    await userEvent.click(screen.getAllByRole('button', { name: 'Mark completed' })[0])
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: 'Mark completed' })).toHaveLength(1),
    )
  })

  it('declines with a reason', async () => {
    stubBookings([pendingBooking])
    let seenBody
    server.use(
      http.post('/api/v1/bookings/:bookingId/reject', async ({ request }) => {
        seenBody = await request.json()
        return HttpResponse.json({ ...pendingBooking, status: 'REJECTED' })
      }),
    )
    window.prompt = vi.fn(() => 'Fully booked that day')

    renderPage()
    await screen.findByText('Deep Home Cleaning')
    await userEvent.click(screen.getByRole('button', { name: 'Decline' }))

    await waitFor(() => expect(seenBody).toEqual({ reason: 'Fully booked that day' }))
  })

  it('shows the honest empty state', async () => {
    stubBookings([])
    renderPage()

    expect(await screen.findByText(/No bookings match your current filter/)).toBeInTheDocument()
  })
})