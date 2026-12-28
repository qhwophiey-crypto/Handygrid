import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { server } from '../../services/mocks/server'
import { setMockSession } from '../../services/mocks/handlers'
import { AuthProvider } from '../../context/AuthContext'
import { clearToken, getToken } from '../../features/auth/tokenStore'
import Verify from './Verify'

// Seam: the verification screen (flow 3): one accessible OTP input, purpose
// copy, masked target, dev-code contract, dead-ends, recovery, cooldown,
// channel choice gated by server capabilities, auto-send on pending login,
// WebOTP autofill, and auto sign-in to the verified user's dashboard.

const EMAIL = 'journey@example.com'

function renderVerify({
  purpose = 'REGISTRATION',
  target = EMAIL,
  channel = 'EMAIL',
  autoSend = false,
} = {}) {
  render(
    <MemoryRouter
      initialEntries={[
        {
          pathname: '/auth/verify',
          search: `?purpose=${purpose}&channel=${channel}`,
          state: { email: target, autoSend },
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

/** Enter a full code into the single OTP input (auto-submit fires at six digits). */
function enterCode(code) {
  fireEvent.change(screen.getByLabelText('6-digit code'), {
    target: { value: code },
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
  vi.unstubAllGlobals()
})
afterAll(() => server.close())

describe('Verify', () => {
  it('shows purpose copy and a masked target, never the raw address', async () => {
    renderVerify()

    expect(screen.getByRole('heading', { name: 'Check your email' })).toBeInTheDocument()
    expect(screen.getByTestId('verify-target')).toHaveTextContent(/^jo•+/)
    expect(screen.getByTestId('verify-target')).not.toHaveTextContent(EMAIL)
    expect(screen.getByRole('link', { name: 'Use a different one' })).toHaveAttribute(
      'href',
      '/auth/register',
    )
    // Capability lookup settles for the channel controls.
    expect(await screen.findByRole('button', { name: /Text \(SMS\)/ })).toBeInTheDocument()
  })

  it('renders one accessible OTP input with numeric keypad and one-time-code autofill', async () => {
    renderVerify()
    await screen.findByRole('button', { name: /Text \(SMS\)/ })

    const input = screen.getByLabelText('6-digit code')
    expect(screen.getAllByRole('textbox')).toHaveLength(1)
    expect(input).toHaveAttribute('inputmode', 'numeric')
    expect(input).toHaveAttribute('autocomplete', 'one-time-code')
    expect(input).toHaveAttribute('maxlength', '6')
    expect(input).toHaveAttribute('pattern', '\\d{6}')
    expect(input).toHaveAccessibleDescription(/6-digit code/i)
  })

  it('verifies with the dev code, draws the check, auto signs in and opens the dashboard', async () => {
    renderVerify()

    enterCode('123456')

    expect(await screen.findByTestId('verify-success')).toHaveTextContent(
      'Verified. Opening your dashboard.',
    )
    expect(
      await screen.findByText('Customer App', {}, { timeout: 3000 }),
    ).toBeInTheDocument()
    expect(getToken()).toMatch(/^mock-access-token-/)
    expect(localStorage.getItem('hg_last_portal')).toBe('customer')
  })

  it('opens the provider dashboard when a provider verifies registration', async () => {
    server.use(
      http.post('/api/v1/auth/verify-registration', () =>
        HttpResponse.json({
          accessToken: 'mock-access-token-provider',
          expiresIn: 900,
          user: {
            publicId: 'usr_provider_verify',
            email: 'provider.verify@example.com',
            phone: '+233201234567',
            firstName: 'Ama',
            lastName: 'Boateng',
            profileImageUrl: null,
            accountStatus: 'ACTIVE',
            emailVerifiedAt: new Date().toISOString(),
            phoneVerifiedAt: null,
            roles: ['PROVIDER'],
            permissions: [],
          },
        }),
      ),
    )
    renderVerify({ target: 'provider.verify@example.com' })

    enterCode('123456')

    expect(
      await screen.findByText('Provider Portal', {}, { timeout: 3000 }),
    ).toBeInTheDocument()
    expect(localStorage.getItem('hg_last_portal')).toBe('provider')
  })

  it('clears and refocuses the code on a wrong code, with inline copy', async () => {
    renderVerify()

    enterCode('111111')

    expect(
      await screen.findByText('That code is not right. Check it and try again.'),
    ).toBeInTheDocument()
    const input = screen.getByLabelText('6-digit code')
    expect(input).toHaveValue('')
    await waitFor(() => expect(input).toHaveFocus())
    expect(input).toHaveAttribute('aria-invalid', 'true')
  })

  it('explains an expired code and keeps resend as the recovery', async () => {
    renderVerify()

    enterCode('000000')

    expect(await screen.findByText(/That code expired/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Send a new code/ })).toBeEnabled()
  })

  it('arms the resend cooldown from the server value and counts down', async () => {
    renderVerify()

    fireEvent.click(await screen.findByRole('button', { name: /Send a new code/ }))

    expect(await screen.findByText(/New code sent/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Resend code in 60s/ })).toBeDisabled()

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
    expect(screen.queryAllByRole('textbox')).toHaveLength(0)
  })

  it('locks the form behind the shared countdown on 429', async () => {
    server.use(
      http.post('/api/v1/auth/verify-registration', () =>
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
    expect(screen.getByLabelText('6-digit code')).toBeDisabled()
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

describe('Verify purpose copy and wiring', () => {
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

describe('Verify registration channel choice', () => {
  it('hides the SMS option when the backend reports SMS unavailable', async () => {
    let capabilitiesFetched = false
    server.use(
      http.get('/api/v1/auth/capabilities', () => {
        capabilitiesFetched = true
        return HttpResponse.json({
          emailConfigured: true,
          smsConfigured: false,
          emailAvailable: true,
          smsAvailable: false,
          otpLogCodes: false,
          channels: ['EMAIL'],
        })
      }),
    )
    renderVerify()

    await waitFor(() => expect(capabilitiesFetched).toBe(true))
    expect(screen.queryByRole('button', { name: /Text \(SMS\)/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Email/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('switches to SMS, sends a fresh code by SMS and verifies on the SMS channel', async () => {
    let resendBody = null
    let verifyBody = null
    server.use(
      http.post('/api/v1/auth/resend', async ({ request }) => {
        resendBody = await request.json()
        return HttpResponse.json({ retryAfterSeconds: 30 })
      }),
      http.post('/api/v1/auth/verify-registration', async ({ request }) => {
        verifyBody = await request.json()
        return HttpResponse.json({
          accessToken: 'mock-access-token-sms',
          expiresIn: 900,
          user: {
            publicId: 'usr_sms_verify',
            email: 'sms.user@example.com',
            phone: '+233241112233',
            firstName: 'Sms',
            lastName: 'Tester',
            profileImageUrl: null,
            accountStatus: 'ACTIVE',
            emailVerifiedAt: null,
            phoneVerifiedAt: new Date().toISOString(),
            roles: ['CUSTOMER'],
            permissions: [],
          },
        })
      }),
    )
    renderVerify({ target: 'sms.user@example.com' })

    fireEvent.click(await screen.findByRole('button', { name: /Text \(SMS\)/ }))

    await waitFor(() => expect(resendBody).toBeTruthy())
    expect(resendBody).toMatchObject({
      channel: 'SMS',
      purpose: 'REGISTRATION',
      target: 'sms.user@example.com',
    })
    expect(await screen.findByText(/We'll text the code to the phone number/)).toBeInTheDocument()

    enterCode('123456')

    await waitFor(() => expect(verifyBody).toBeTruthy())
    expect(verifyBody).toMatchObject({
      email: 'sms.user@example.com',
      code: '123456',
      channel: 'SMS',
    })
    expect(
      await screen.findByText('Customer App', {}, { timeout: 3000 }),
    ).toBeInTheDocument()
  })
})

describe('Verify arriving from a blocked unverified login', () => {
  it('auto-sends a fresh code when the cooldown allows', async () => {
    let resendBody = null
    server.use(
      http.post('/api/v1/auth/resend', async ({ request }) => {
        resendBody = await request.json()
        return HttpResponse.json({ retryAfterSeconds: 30 })
      }),
    )
    renderVerify({ target: 'pending.auto@example.com', autoSend: true })

    await waitFor(() => expect(resendBody).toBeTruthy())
    expect(resendBody).toMatchObject({
      channel: 'EMAIL',
      purpose: 'REGISTRATION',
      target: 'pending.auto@example.com',
    })
    expect(await screen.findByText(/New code sent/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Resend code in 30s/ })).toBeDisabled()
  })

  it('respects the cooldown without showing an error when a code was just sent', async () => {
    let calls = 0
    server.use(
      http.post('/api/v1/auth/resend', () => {
        calls += 1
        return HttpResponse.json(
          { code: 'RATE_LIMITED' },
          { status: 429, headers: { 'Retry-After': '30' } },
        )
      }),
    )
    renderVerify({ target: 'pending.cool@example.com', autoSend: true })

    const countdown = await screen.findByText(/You can send another code in/)
    expect(countdown).toHaveTextContent('30 seconds')
    expect(screen.getByRole('button', { name: /Resend code in 30s/ })).toBeDisabled()
    // The code already sent can still be entered during the resend cooldown.
    expect(screen.getByLabelText('6-digit code')).toBeEnabled()
    expect(screen.queryByText(/New code sent/)).not.toBeInTheDocument()
    expect(calls).toBe(1)
  })
})

describe('Verify WebOTP autofill', () => {
  it('fills the code from an SMS credential when the browser supports WebOTP', async () => {
    const originalCredentials = Object.getOwnPropertyDescriptor(navigator, 'credentials')
    const get = vi.fn(async () => ({ code: '123456' }))
    Object.defineProperty(window, 'OTPCredential', {
      configurable: true,
      value: function OTPCredential() {},
    })
    Object.defineProperty(navigator, 'credentials', {
      configurable: true,
      value: { get },
    })
    try {
      renderVerify({ target: 'webotp.user@example.com', channel: 'SMS' })

      expect(
        await screen.findByText('Customer App', {}, { timeout: 3000 }),
      ).toBeInTheDocument()
      expect(get).toHaveBeenCalled()
      expect(get.mock.calls[0][0].otp.transport).toContain('sms')
    } finally {
      delete window.OTPCredential
      if (originalCredentials) {
        Object.defineProperty(navigator, 'credentials', originalCredentials)
      } else {
        delete navigator.credentials
      }
    }
  })
})
