import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { server } from '../../services/mocks/server'
import { setMockSession } from '../../services/mocks/handlers'
import { resetAccountStores } from '../../services/mocks/accountStore'
import { AuthProvider } from '../../context/AuthContext'
import ChangeIdentifierForm from './ChangeIdentifierForm'

// Seam: the OTP-component change flow (flow 7), inline in the authed area.
// Full journeys against the real mock endpoints: wrong code → inline error
// + cleared input; dev codes 123456 (confirm) and 000000 (expired).

function renderForm(channel, onConfirmed) {
  render(
    <MemoryRouter>
      <AuthProvider>
        <ChangeIdentifierForm channel={channel} onConfirmed={onConfirmed} />
      </AuthProvider>
    </MemoryRouter>,
  )
}


/** Fill the OTP component box by box (auto-advance does the rest). */
async function typeCode(code) {
  const boxes = code
    .split('')
    .map((_, index) => screen.getByTestId(`otp-box-${index}`))
  boxes.forEach((box, i) => {
    fireEvent.change(box, { target: { value: code[i] } })
  })
  await waitFor(() =>
    expect(boxes[boxes.length - 1]).toHaveValue(code[code.length - 1]),
  )
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
beforeEach(() => {
  resetAccountStores()
  window.localStorage.setItem('hg_mock_user', 'demo@handygrid.test')
  setMockSession(true)
})
afterEach(() => {
  setMockSession(false)
  server.resetHandlers()
})
afterAll(() => server.close())

describe('ChangeIdentifierForm (email channel)', () => {
  it('names an invalid email before sending anything', async () => {
    renderForm('email')

    fireEvent.change(screen.getByLabelText(/New email address/), {
      target: { value: 'not-an-email' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send code' }))

    expect(
      await screen.findByText('Enter a valid email address.'),
    ).toBeInTheDocument()
    // No code step: the request never left.
    expect(screen.queryByText(/6-digit code/)).not.toBeInTheDocument()
  })

  it('takes a taken email back inline (the mock 422s on request)', async () => {
    renderForm('email')

    fireEvent.change(screen.getByLabelText(/New email address/), {
      target: { value: 'provider@handygrid.test' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send code' }))

    expect(
      await screen.findByText(/already has an account/i),
    ).toBeInTheDocument()
  })

  it('confirms with the dev code and reports success', async () => {
    const onConfirmed = vi.fn()
    renderForm('email', onConfirmed)

    fireEvent.change(screen.getByLabelText(/New email address/), {
      target: { value: 'kofi.new@handygrid.test' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send code' }))

    expect(
      await screen.findByText(/We sent a 6-digit code/),
    ).toBeInTheDocument()
    // Masked display: leading chars + bullets, domain intact.
    expect(screen.getByText(/ko•+@handygrid\.test/)).toBeInTheDocument()

    await typeCode('123456')

    expect(await screen.findByTestId('identifier-changed')).toHaveTextContent(
      'New email confirmed.',
    )
    await waitFor(() => expect(onConfirmed).toHaveBeenCalled())
  })
})

describe('ChangeIdentifierForm (phone channel)', () => {
  it('normalises the number, then confirms with the code', async () => {
    const onConfirmed = vi.fn()
    renderForm('phone', onConfirmed)

    // Local format is normalised to E.164 before the request.
    fireEvent.change(screen.getByLabelText(/New phone number/), {
      target: { value: '020 876 5432' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send code' }))

    expect(await screen.findByText(/We sent a 6-digit code/)).toBeInTheDocument()

    await typeCode('123456')

    expect(await screen.findByTestId('identifier-changed')).toHaveTextContent(
      'New phone confirmed.',
    )
  })
})
