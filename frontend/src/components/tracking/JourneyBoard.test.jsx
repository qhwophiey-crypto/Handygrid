import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import JourneyBoard from './JourneyBoard'
import {
  fetchJourneySession,
  fetchLatestLocation,
  fetchLocationHistory,
  fetchMyBookings,
  postLocationUpdate,
  startJourney,
  stopJourney,
} from '../../services/trackingService'

vi.mock('../../services/trackingService', () => ({
  fetchMyBookings: vi.fn(),
  fetchJourneySession: vi.fn(),
  fetchLatestLocation: vi.fn(),
  fetchLocationHistory: vi.fn(),
  postLocationUpdate: vi.fn(),
  startJourney: vi.fn(),
  stopJourney: vi.fn(),
}))

const BOOKINGS = [
  { id: 42, bookingReference: 'HG-42', serviceTitle: 'Sink repair', status: 'CONFIRMED' },
]

describe('JourneyBoard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    fetchMyBookings.mockResolvedValue(BOOKINGS)
    fetchJourneySession.mockResolvedValue(null)
    fetchLatestLocation.mockRejectedValue(new Error('Not found'))
    fetchLocationHistory.mockResolvedValue({ content: [], totalElements: 0, totalPages: 0, number: 0 })
    let sessionActive = false
    fetchJourneySession.mockImplementation(() =>
      Promise.resolve(sessionActive ? { status: 'ACTIVE', id: 7 } : null),
    )
    startJourney.mockImplementation(() => {
      sessionActive = true
      return Promise.resolve({ status: 'ACTIVE' })
    })
    stopJourney.mockImplementation(() => {
      sessionActive = false
      return Promise.resolve({ status: 'STOPPED' })
    })
    postLocationUpdate.mockResolvedValue({ id: 9 })
  })

  it('shows trackable bookings and awaiting-provider state for customers', async () => {
    render(<JourneyBoard mode="customer" />)

    expect(await screen.findByText('Sink repair')).toBeInTheDocument()
    expect(screen.getByText('Awaiting provider')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /start sharing/i })).not.toBeInTheDocument()
  })

  it('lets providers start sharing and send a manual location point', async () => {
    const user = userEvent.setup()
    render(<JourneyBoard mode="provider" />)

    expect(await screen.findByRole('button', { name: /start sharing/i })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /start sharing/i }))
    await waitFor(() => expect(startJourney).toHaveBeenCalledWith(42))
    await user.type(screen.getByLabelText('Latitude'), '5.6037')
    await user.type(screen.getByLabelText('Longitude'), '-0.1870')
    const sendButton = await screen.findByRole('button', { name: /send location point/i })
    await waitFor(() => expect(sendButton).toBeEnabled())
    await user.click(sendButton)
    await waitFor(() =>
      expect(postLocationUpdate).toHaveBeenCalledWith(42, {
        latitude: 5.6037,
        longitude: -0.187,
      }),
    )
  })

  it('shows a live session and recent trail when location data exists', async () => {
    fetchJourneySession.mockResolvedValue({ status: 'ACTIVE', id: 7 })
    fetchLatestLocation.mockResolvedValue({
      id: 10,
      latitude: 5.61,
      longitude: -0.19,
      accuracyMeters: 12,
      recordedAt: '2026-12-23T10:00:00',
    })
    fetchLocationHistory.mockResolvedValue({
      content: [
        {
          id: 10,
          latitude: 5.61,
          longitude: -0.19,
          accuracyMeters: 12,
          recordedAt: '2026-12-23T10:00:00',
        },
      ],
      totalElements: 1,
      totalPages: 1,
      number: 0,
    })
    render(<JourneyBoard mode="customer" />)

    expect(await screen.findByText('Sharing live')).toBeInTheDocument()
    expect(screen.getByTitle('5.61000, -0.19000')).toBeInTheDocument()
    expect(screen.getByText('Live position')).toBeInTheDocument()
  })
})
