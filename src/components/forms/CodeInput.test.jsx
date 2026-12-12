import { describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import CodeInput from './CodeInput'

/** Controlled harness: the real parent owns the value (as Verify does). */
function Harness(props) {
  const [value, setValue] = useState('')
  return <CodeInput value={value} onChange={setValue} {...props} />
}

// Seam: the OTP component (ui-spec §4): 6 boxes, paste support, auto-advance
// and backstep, `autocomplete="one-time-code"` on the first box only, error
// focus-back, and the auto-submit once the sixth digit lands.

function setup(overrides = {}) {
  const onChange = vi.fn()
  const onComplete = vi.fn()
  render(
    <CodeInput value="" onChange={onChange} onComplete={onComplete} {...overrides} />,
  )
  const boxes = screen.getAllByRole('textbox')
  return { onChange, onComplete, boxes }
}

describe('CodeInput', () => {
  it('renders six labelled numeric boxes with one-time-code on the first only', () => {
    const { boxes } = setup()

    expect(boxes).toHaveLength(6)
    expect(boxes[0]).toHaveAttribute('autocomplete', 'one-time-code')
    expect(boxes[5]).toHaveAttribute('autocomplete', 'off')
    expect(boxes[0]).toHaveAttribute('inputmode', 'numeric')
    expect(boxes[0]).toHaveAccessibleName('Digit 1 of 6')
  })

  it('accepts a digit and advances focus', () => {
    const { onChange, boxes } = setup()

    fireEvent.change(boxes[0], { target: { value: '4' } })

    expect(onChange).toHaveBeenCalledWith('4')
    expect(boxes[1]).toHaveFocus()
  })

  it('rejects non-digits entirely', () => {
    const { onChange, boxes } = setup()

    fireEvent.change(boxes[0], { target: { value: 'a' } })

    expect(onChange).toHaveBeenCalledWith('')
  })

  it('backspaces from an empty box to clear and focus the previous one', () => {
    const onChange = vi.fn()
    render(<CodeInput value="12" onChange={onChange} />)
    const boxes = screen.getAllByRole('textbox')

    boxes[2].focus()
    fireEvent.keyDown(boxes[2], { key: 'Backspace' })

    expect(onChange).toHaveBeenCalledWith('1')
    expect(boxes[1]).toHaveFocus()
  })

  it('pastes a full code into the boxes and focuses the last one', () => {
    const onChange = vi.fn()
    render(<CodeInput value="" onChange={onChange} />)
    const boxes = screen.getAllByRole('textbox')

    fireEvent.paste(boxes[0], {
      clipboardData: { getData: () => '123456' },
    })

    expect(onChange).toHaveBeenCalledWith('123456')
    expect(boxes[5]).toHaveFocus()
  })

  it('strips non-digits from a pasted code and keeps the first six', () => {
    const onChange = vi.fn()
    render(<CodeInput value="" onChange={onChange} />)
    const boxes = screen.getAllByRole('textbox')

    fireEvent.paste(boxes[2], {
      clipboardData: { getData: () => '12 34-56 789' },
    })

    expect(onChange).toHaveBeenCalledWith('123456')
  })

  it('fires onComplete exactly when the sixth digit lands', async () => {
    const onComplete = vi.fn()
    render(<Harness onComplete={onComplete} />)

    const boxes = screen.getAllByRole('textbox')
    '12345'.split('').forEach((digit, index) => {
      fireEvent.change(boxes[index], { target: { value: digit } })
    })
    fireEvent.change(boxes[5], { target: { value: '6' } })

    await screen.findByDisplayValue('6')
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledWith('123456')
  })

  it('spreads a multi-digit keystroke across following boxes', () => {
    render(<Harness />)
    const boxes = screen.getAllByRole('textbox')

    fireEvent.change(boxes[0], { target: { value: '12' } })
    fireEvent.change(boxes[1], { target: { value: '34' } })

    expect(boxes[0]).toHaveValue('1')
    expect(boxes[1]).toHaveValue('3')
    // Two chars typed at index 1 fill boxes 1-2; focus lands on box 3.
    expect(boxes[3]).toHaveFocus()
  })

  it('marks the boxes invalid and refocuses the first box on error', () => {
    render(<CodeInput value="123456" onChange={vi.fn()} error="That code is not right." />)
    const boxes = screen.getAllByRole('textbox')

    expect(boxes[0]).toHaveAttribute('aria-invalid', 'true')
    expect(boxes[0]).toHaveFocus()
  })
})
