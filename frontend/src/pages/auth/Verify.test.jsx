import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { server } from '../../services/mocks/server'
import { setMockSession } from '../../services/mocks/handlers'
import { AuthProvider } from '../../context/AuthContext'
import { clearToken } from '../../features/auth/tokenStore'
import Verify from './Verify'

// Seam: the verification screen (flow 3): purpose/channel from the query,
// target from location state (never the URL), the dev-code contract, the
// dead-ends (409 already-used), recovery (410 expired -> resend), the shared
// 429 countdown, and the purpose redirect after the check draw.

const EMAIL = 'journey@example.com'

function renderVerify({ purpose = 'REGISTRATION', target = EMAIL } = {}) {
  render(
    <MemoryRouter
      initialEntries={[
        {
          pathname: '/auth/verify',
          search: `?purpose=${purpose}&channel=EMAIL`,
          state: { email: target },
        },
      ]}
    >
      <AuthProvider>
        <Routes>
          <Route path="/auth/verify" element={<Verify />} />
          <Route path="/auth/login" element={<div>Login Route</div>} />
          <Route path="/auth/register" element={<div>Register Route</div>} />
          <Route path="/app" element={<div>Customer App</div>} />
          <Route path="/provider" element={<div>Provider Portal</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

/** Type a full code into the boxes (auto-advance drives the state). */
function enterCode(code) {
  code.split('').forEach((digit, index) => {
    fireEvent.change(screen.getAllByRole('textbox')[index], {
      target: { value: digit },
    })
  })
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
beforeEach(() => {
  setMockSession(false)
})
afterEach(() => {
  clearToken()
  setMockSession(false)
  server.resetHandlers()
})
afterAll(() => server.close())

describe('Verify', () => {
  it('shows purpose copy and a masked target, never the raw address', () => {
    renderVerify()

    expect(screen.getByRole('heading', { name: 'Check your email' })).toBeInTheDocument()
    expect(screen.getByTestId('verify-target')).toHaveTextContent(/^jo•+/)
    expect(screen.getByTestId('verify-target')).not.toHaveTextContent(EMAIL)
    expect(screen.getByRole('link', { name: 'Use a different one' })).toHaveAttribute(
      'href',
      '/auth/register',
    )
  })

  it('verifies with the dev code, draws the check and redirects by purpose', async () => {
    renderVerify()

    enterCode('123456')

    expect(await screen.findByTestId('verify-success')).toHaveTextContent(
      'Email verified. Sign in and pick up your craft.',
    )
    // The redirect fires 900 ms after the check draw — wait it out rather
    // than fake timers (they freeze the async utilities too).
    expect(
      await screen.findByText('Login Route', {}, { timeout: 3000 }),
    ).toBeInTheDocument()
  })

  it('clears and refocuses the code on a wrong code, with inline copy', async () => {
    renderVerify()

    enterCode('111111')

    expect(
      await screen.findByText('That code is not right. Check and try again.'),
    ).toBeInTheDocument()
    const boxes = screen.getAllByRole('textbox')
    expect(boxes[0]).toHaveValue('')
    // Focus lands in a CodeInput effect after the error renders; wait for
    // the condition instead of racing the effect under parallel load.
    await waitFor(() => expect(boxes[0]).toHaveFocus())
  })

  it('explains an expired code and keeps resend as the recovery', async () => {
    renderVerify()

    enterCode('000000')

    expect(await screen.findByText(/That code expired/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Send a new code/ })).toBeEnabled()
  })

  it('arms the resend cooldown from the server value and counts down', async () => {
    renderVerify()

    fireEvent.click(screen.getByRole('button', { name: /Send a new code/ }))

    expect(await screen.findByText(/New code sent/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Resend code in 60s/ })).toBeDisabled()

    // A real second of countdown (fake timers would freeze the finds above).
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 1050))
    })
    expect(screen.getByRole('button', { name: /Resend code in 59s/ })).toBeDisabled()
  })

  it('shows the already-verified dead-end with the sign-in recovery (409)', async () => {
    renderVerify({ target: 'demo@handygrid.test' })

    enterCode('123456')

    expect(
      await screen.findByText(/This email is already verified/),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/auth/login',
    )
    // No code entry on a dead-end — the recovery is the link, not a retry.
    expect(screen.queryAllByRole('textbox')).toHaveLength(0)
  })

  it('locks the form behind the shared countdown on 429', async () => {
    server.use(
      http.post('/api/v1/auth/verify-email', () =>
        HttpResponse.json(
          { code: 'RATE_LIMITED' },
          { status: 429, headers: { 'Retry-After': '30' } },
        ),
      ),
    )
    renderVerify()

    enterCode('123456')

    const countdown = await screen.findByText(/Too many attempts/)
    expect(countdown).toHaveTextContent('30 seconds')
    expect(screen.getAllByRole('textbox')[0]).toBeDisabled()
    // The resend affordance renames itself while cooling down.
    expect(
      screen.getByRole('button', { name: /Resend code in 30s/ }),
    ).toBeDisabled()
  })

  it('gives the honest entry-point fallback on a direct visit without a target', () => {
    render(
      <MemoryRouter initialEntries={['/auth/verify?purpose=REGISTRATION&channel=EMAIL']}>
        <AuthProvider>
          <Routes>
            <Route path="/auth/verify" element={<Verify />} />
            <Route path="/auth/login" element={<div>Login Route</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )

    expect(
      screen.getByText(/Open the verification screen from where you started/),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to sign in' })).toHaveAttribute(
      'href',
      '/auth/login',
    )
    expect(screen.queryAllByRole('textbox')).toHaveLength(0)
  })
})

describe('Verify purpose copy', () => {
  it('adapts the heading for other purposes (channel/purpose agnostic)', () => {
    renderVerify({ purpose: 'EMAIL_CHANGE' })

    expect(
      screen.getByRole('heading', { name: 'Confirm your new email' }),
    ).toBeInTheDocument()
  })

  it('sends EMAIL_CHANGE purpose to the real verify-email endpoint', async () => {
    let captured = null
    server.use(
      http.post('/api/v1/auth/verify-email', async ({ request }) => {
        captured = await request.json()
        return new HttpResponse(null, { status: 204 })
      }),
    )
    renderVerify({ purpose: 'EMAIL_CHANGE', target: 'new.address@example.com' })

    enterCode('123456')

    await waitFor(() => expect(captured).toBeTruthy())
    expect(captured).toMatchObject({
      email: 'new.address@example.com',
      code: '123456',
      purpose: 'EMAIL_CHANGE',
    })
  })

  it('sends PHONE_CHANGE to the real verify-phone endpoint', async () => {
    let captured = null
    server.use(
      http.post('/api/v1/auth/verify-phone', async ({ request }) => {
        captured = await request.json()
        return new HttpResponse(null, { status: 204 })
      }),
    )
    renderVerify({ purpose: 'PHONE_CHANGE', target: '+233241112233' })

    expect(
      screen.getByRole('heading', { name: 'Confirm your new phone' }),
    ).toBeInTheDocument()
    enterCode('123456')

    await waitFor(() => expect(captured).toBeTruthy())
    expect(captured).toMatchObject({
      phone: '+233241112233',
      code: '123456',
      purpose: 'PHONE_CHANGE',
    })
  })
})

// Placed last: verifying the seeded pending user flips its mock override to
// ACTIVE, which must not leak into the guest cases above.
describe('Verify while authenticated', () => {
  it('reloads the user and lands on the role home after a REGISTRATION success', async () => {
    // Boot restore signs in as the seeded unverified (PENDING) user; the
    // verify screen is reachable while authenticated (no GuestOnly).
    window.localStorage.setItem('hg_mock_user', 'pending@handygrid.test')
    setMockSession(true)
    renderVerify({ target: 'pending@handygrid.test' })

    enterCode('123456')

    expect(await screen.findByTestId('verify-success')).toHaveTextContent(
      'Email verified. Sign in and pick up your craft.',
    )
    // Authenticated REGISTRATION success -> reloadUser() -> roleHome (/app),
    // not the guest /auth/login?verified=1 landing.
    expect(
      await screen.findByText('Customer App', {}, { timeout: 3000 }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Login Route')).not.toBeInTheDocument()
  })
})
