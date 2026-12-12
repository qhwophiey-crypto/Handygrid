import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SubmitButton from '../SubmitButton'

// Seam: the submit contract — stable accessible name, loading state
// (disabled + aria-busy), double-submit protection.

describe('SubmitButton', () => {
  it('renders its accessible name', () => {
    render(<SubmitButton>Create my account</SubmitButton>)

    expect(
      screen.getByRole('button', { name: 'Create my account' }),
    ).toBeInTheDocument()
  })

  it('disables and announces busy while loading, keeping the name', () => {
    render(<SubmitButton loading>Create my account</SubmitButton>)

    const button = screen.getByRole('button', { name: 'Create my account' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
  })

  it('protects against double submits', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    const { rerender } = render(
      <SubmitButton loading onClick={onClick}>
        Create my account
      </SubmitButton>,
    )

    await user.click(screen.getByRole('button', { name: 'Create my account' }))
    expect(onClick).not.toHaveBeenCalled()

    rerender(
      <SubmitButton loading={false} onClick={onClick}>
        Create my account
      </SubmitButton>,
    )
    await user.click(screen.getByRole('button', { name: 'Create my account' }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('defaults to type submit inside a form', () => {
    render(<SubmitButton>Save</SubmitButton>)

    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute(
      'type',
      'submit',
    )
  })
})
