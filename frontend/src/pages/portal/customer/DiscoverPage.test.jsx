import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { server } from '../../../services/mocks/server'
import DiscoverPage from './DiscoverPage'

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      firstName: 'Kofi',
      lastName: 'Mensah',
      email: 'kofi@handygrid.test',
      phone: '+233241234567',
    },
  }),
}))

vi.mock('../../../services/accountService', () => ({
  fetchAddresses: vi.fn().mockResolvedValue([]),
}))

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function renderDiscoverPage() {
  return render(
    <MemoryRouter>
      <DiscoverPage />
    </MemoryRouter>,
  )
}

describe('customer discovery page', () => {
  it('loads sample services and filters results by category', async () => {
    const user = userEvent.setup()
    renderDiscoverPage()

    expect(await screen.findByText('Event photography coverage')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Plumbing and electrical' }))

    expect(await screen.findByText('Leak repair and pipe fixing')).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.queryByText('Event photography coverage')).not.toBeInTheDocument()
    })
  })

  it('applies the location search when the form is submitted', async () => {
    const user = userEvent.setup()
    renderDiscoverPage()

    await screen.findByText('Event photography coverage')
    await user.type(
      screen.getByRole('searchbox', { name: 'Service or provider' }),
      'drone',
    )
    await user.type(screen.getByRole('searchbox', { name: 'Location' }), 'Anaji')
    await user.click(screen.getByRole('button', { name: 'Search services' }))

    expect(await screen.findByText('Drone aerial footage')).toBeInTheDocument()
    expect(screen.queryByText('Event photography coverage')).not.toBeInTheDocument()
  })
})
