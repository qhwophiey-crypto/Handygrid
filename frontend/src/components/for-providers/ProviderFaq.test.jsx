import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import ProviderFaq from './ProviderFaq'

const ITEMS = [
  {
    id: 'cost',
    question: 'What does it cost to join HANDY GRID?',
    answer: 'There are zero subscription fees.',
  },
  {
    id: 'verification',
    question: 'How are providers verified?',
    answer: 'Identity and credentials are checked.',
  },
  {
    id: 'payouts',
    question: 'How and when do I get paid?',
    answer: 'Payouts go to your Mobile Money or bank account.',
  },
]

describe('ProviderFaq', () => {
  it('renders all questions with the first answer open and others hidden', () => {
    render(<ProviderFaq items={ITEMS} />)

    expect(screen.getByRole('button', { name: ITEMS[0].question })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(screen.getByRole('region', { name: ITEMS[0].question })).toHaveTextContent(
      ITEMS[0].answer,
    )
    expect(screen.getByRole('button', { name: ITEMS[1].question })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(screen.queryByRole('region', { name: ITEMS[1].question })).not.toBeInTheDocument()
  })

  it('opens another answer and closes the previous one', async () => {
    const user = userEvent.setup()
    render(<ProviderFaq items={ITEMS} />)

    await user.click(screen.getByRole('button', { name: ITEMS[1].question }))

    expect(screen.getByRole('button', { name: ITEMS[1].question })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(screen.getByRole('button', { name: ITEMS[0].question })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(screen.getByRole('region', { name: ITEMS[1].question })).toHaveTextContent(
      ITEMS[1].answer,
    )
    expect(screen.queryByRole('region', { name: ITEMS[0].question })).not.toBeInTheDocument()
  })

  it('closes the open answer when its trigger is clicked again', async () => {
    const user = userEvent.setup()
    render(<ProviderFaq items={ITEMS} />)

    await user.click(screen.getByRole('button', { name: ITEMS[0].question }))

    expect(screen.getByRole('button', { name: ITEMS[0].question })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(screen.queryByRole('region', { name: ITEMS[0].question })).not.toBeInTheDocument()
  })

  it('keeps every trigger and panel id linked after toggling', async () => {
    const user = userEvent.setup()
    render(<ProviderFaq items={ITEMS} />)

    await user.click(screen.getByRole('button', { name: ITEMS[1].question }))

    ITEMS.forEach((item) => {
      const trigger = screen.getByRole('button', { name: item.question })
      expect(trigger.id).toBeTruthy()
      const panel = document.getElementById(trigger.getAttribute('aria-controls'))
      expect(panel).not.toBeNull()
      expect(panel).toHaveAttribute('aria-labelledby', trigger.id)
    })
  })
})
