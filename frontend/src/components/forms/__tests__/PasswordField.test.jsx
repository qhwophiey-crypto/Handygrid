import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import PasswordField from '../PasswordField'

// Seam: the public password contract — label, show/hide toggle with its
// accessible name/pressed state, caps-lock hint, linked error.

describe('PasswordField', () => {
  it('masks the value by default and reveals it on toggle', async () => {
    const user = userEvent.setup()
    render(<PasswordField label="Password" autoComplete="current-password" />)

    const input = screen.getByLabelText('Password')
    expect(input).toHaveAttribute('type', 'password')

    await user.click(screen.getByRole('button', { name: 'Show password' }))
    expect(input).toHaveAttribute('type', 'text')

    await user.click(screen.getByRole('button', { name: 'Hide password' }))
    expect(input).toHaveAttribute('type', 'password')
  })

  it('uses a single-space placeholder so the floating label owns the empty state', () => {
    render(<PasswordField label="Password" autoComplete="current-password" />)

    // Bootstrap floats the label off :placeholder-shown; a label-text
    // placeholder would render garbled underneath the floating label.
    expect(screen.getByLabelText('Password')).toHaveAttribute('placeholder', ' ')
  })

  it('exposes the toggle state to assistive tech', async () => {
    const user = userEvent.setup()
    render(<PasswordField label="Password" />)

    const toggle = screen.getByRole('button', { name: 'Show password' })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
  })

  it('shows the caps lock hint only while Caps Lock is on', () => {
    render(<PasswordField label="Password" showCapsLockHint />)

    const input = screen.getByLabelText('Password')
    expect(screen.queryByText('Caps Lock is on.')).not.toBeInTheDocument()

    // jsdom's KeyboardEvent ignores `capsLock` in its init dict, so dispatch a
    // real event with getModifierState patched on it — exactly what React's
    // synthetic event delegates to in real browsers.
    const capsOn = new KeyboardEvent('keydown', { key: 'A', bubbles: true })
    capsOn.getModifierState = (keyArg) => keyArg === 'CapsLock'
    fireEvent(input, capsOn)
    expect(screen.getByText('Caps Lock is on.')).toBeInTheDocument()

    const capsOff = new KeyboardEvent('keydown', { key: 'a', bubbles: true })
    capsOff.getModifierState = () => false
    fireEvent(input, capsOff)
    expect(screen.queryByText('Caps Lock is on.')).not.toBeInTheDocument()
  })

  it('links the error and marks the field invalid', () => {
    render(<PasswordField label="Password" error="Use at least 8 characters." />)

    const input = screen.getByLabelText('Password')
    const error = screen.getByRole('alert')

    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input.getAttribute('aria-describedby')).toBe(error.id)
    expect(error).toHaveTextContent('Use at least 8 characters.')
  })

  it('carries the new-password autocomplete for creation forms', () => {
    render(<PasswordField label="New password" autoComplete="new-password" />)

    expect(screen.getByLabelText('New password')).toHaveAttribute(
      'autocomplete',
      'new-password',
    )
  })
})
