import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FloatingLabelField from '../FloatingLabelField'

// Seam: the public field contract — accessible name, attribute pass-through,
// linked errors and hints (react-testing query priority: role/label first).

describe('FloatingLabelField', () => {
  it('connects the floating label to the input', () => {
    render(<FloatingLabelField label="Email address" type="email" />)

    expect(screen.getByRole('textbox', { name: 'Email address' })).toBeInTheDocument()
    expect(screen.getByLabelText('Email address')).toHaveAttribute('type', 'email')
  })

  it('uses a single-space placeholder so the floating label owns the empty state', () => {
    render(<FloatingLabelField label="Email address" type="email" />)

    // Bootstrap floats the label off :placeholder-shown; a label-text
    // placeholder would render garbled underneath the floating label.
    expect(screen.getByLabelText('Email address')).toHaveAttribute('placeholder', ' ')
  })

  it('passes autocomplete and inputmode through', () => {
    render(
      <FloatingLabelField
        label="Phone (Ghana)"
        type="tel"
        autoComplete="tel"
        inputMode="tel"
      />,
    )

    const input = screen.getByRole('textbox', { name: 'Phone (Ghana)' })
    expect(input).toHaveAttribute('autocomplete', 'tel')
    expect(input).toHaveAttribute('inputmode', 'tel')
  })

  it('links the error message and marks the field invalid', () => {
    render(
      <FloatingLabelField label="Email address" error="That email is not valid." />,
    )

    const input = screen.getByRole('textbox', { name: 'Email address' })
    const error = screen.getByRole('alert')

    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input.getAttribute('aria-describedby')).toBe(error.id)
    expect(error).toHaveTextContent('That email is not valid.')
  })

  it('links a hint, and both hint and error when both are present', () => {
    const { rerender } = render(
      <FloatingLabelField label="Email address" hint="We never share your email." />,
    )

    let describedBy = screen
      .getByRole('textbox', { name: 'Email address' })
      .getAttribute('aria-describedby')
    expect(screen.getByText('We never share your email.')).toHaveAttribute(
      'id',
      describedBy,
    )

    rerender(
      <FloatingLabelField
        label="Email address"
        hint="We never share your email."
        error="That email is not valid."
      />,
    )
    describedBy = screen
      .getByRole('textbox', { name: 'Email address' })
      .getAttribute('aria-describedby')
    expect(describedBy.split(' ')).toHaveLength(2)
  })

  it('reports what the user types', async () => {
    const user = userEvent.setup()
    render(<FloatingLabelField label="First name" autoComplete="given-name" />)

    await user.type(screen.getByRole('textbox', { name: 'First name' }), 'Kofi')

    expect(screen.getByDisplayValue('Kofi')).toBeInTheDocument()
  })
})
