import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import FaqAccordion from './FaqAccordion'

const ITEMS = [
  { id: 'one', question: 'How are professionals verified?', answer: 'Identity and credentials are checked.' },
  { id: 'two', question: 'How does escrow work?', answer: 'Payment is held until approval.' },
  { id: 'three', question: 'Which areas are covered?', answer: 'Takoradi, Sekondi and nearby towns.' },
]

describe('FaqAccordion', () => {
  it('renders all questions, opens the first answer, and hides the rest', () => {
    render(<FaqAccordion items={ITEMS} />)

    expect(screen.getByRole('button', { name: ITEMS[0].question })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('region', { name: ITEMS[0].question })).toHaveTextContent(ITEMS[0].answer)
    expect(screen.getByRole('button', { name: ITEMS[1].question })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('region', { name: ITEMS[1].question })).not.toBeInTheDocument()
  })

  it('opens another answer and closes the previous one', async () => {
    const user = userEvent.setup()
    render(<FaqAccordion items={ITEMS} />)

    await user.click(screen.getByRole('button', { name: ITEMS[1].question }))

    expect(screen.getByRole('button', { name: ITEMS[1].question })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: ITEMS[0].question })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('region', { name: ITEMS[1].question })).toHaveTextContent(ITEMS[1].answer)
    expect(screen.queryByRole('region', { name: ITEMS[0].question })).not.toBeInTheDocument()
  })

  it('closes the open answer when its trigger is clicked again', async () => {
    const user = userEvent.setup()
    render(<FaqAccordion items={ITEMS} />)

    await user.click(screen.getByRole('button', { name: ITEMS[0].question }))

    expect(screen.getByRole('button', { name: ITEMS[0].question })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('region', { name: ITEMS[0].question })).not.toBeInTheDocument()
  })

  it('links each trigger and panel with matching ids', () => {
    render(<FaqAccordion items={ITEMS} />)

    ITEMS.forEach((item) => {
      const trigger = screen.getByRole('button', { name: item.question })
      expect(trigger.id).toBeTruthy()
      const panel = document.getElementById(trigger.getAttribute('aria-controls'))
      expect(panel).not.toBeNull()
      expect(panel).toHaveAttribute('aria-labelledby', trigger.id)
    })
  })
})
