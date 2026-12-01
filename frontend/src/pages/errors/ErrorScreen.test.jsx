import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, RouterProvider, Routes, createMemoryRouter } from 'react-router'
import ErrorScreen from './ErrorScreen'
import ErrorPage from '../ErrorPage'

// Seam: the designed 401/403/404/500 screens (ui-spec §3 Permission state)
// and the router boundary mapping any thrown error onto them.

describe('ErrorScreen variants', () => {
  const cases = [
    [401, 'Your session has ended', 'Sign in'],
    [403, 'You do not have access to that area', 'Go to the home page'],
    [404, 'We could not find that page', 'Go to the home page'],
    [500, 'Something went wrong', 'Go to the home page'],
  ]

  it.each(cases)('renders the %i screen with its primary action', (status, title, cta) => {
    render(
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<ErrorScreen status={status} />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: cta })).toBeInTheDocument()
    expect(screen.getByText(String(status))).toBeInTheDocument()
  })

  it('points 401s at sign-in', () => {
    render(
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<ErrorScreen status={401} />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/auth/login')
  })
})

describe('ErrorPage boundary mapping', () => {
  function Throwing() {
    throw new Error('unexpected')
  }

  it('maps a thrown render error to the 500 screen', () => {
    // Silence the expected console error from the boundary.
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const router = createMemoryRouter(
      [
        {
          path: '/explode',
          element: <Throwing />,
          errorElement: <ErrorPage />,
        },
      ],
      { initialEntries: ['/explode'] },
    )
    render(<RouterProvider router={router} />)

    expect(screen.getByTestId('hg-error-500')).toBeInTheDocument()

    vi.mocked(console.error).mockRestore()
  })

  it('maps a no-match route to the 404 screen', () => {
    const router = createMemoryRouter(
      [{ path: '/', element: <div>Home</div>, errorElement: <ErrorPage /> }],
      { initialEntries: ['/nope'] },
    )
    render(<RouterProvider router={router} />)

    expect(screen.getByTestId('hg-error-404')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'We could not find that page' }),
    ).toBeInTheDocument()
  })
})
