import { useEffect, useId, useRef } from 'react'
/**
 * The 6-digit OTP input (ui-spec §4): one box per digit, paste support,
 * auto-advance and backstep, `autocomplete="one-time-code"` on the first box,
 * error shake that respects reduced motion, success check draw. Channel- and
 * purpose-agnostic (flow 3): the screen owns what happens with the value.
 *
 * @param {object} props
 * @param {string} props.value The full code, one char per box.
 * @param {(code: string) => void} props.onChange
 * @param {(code: string) => void} [props.onComplete] Fires once at 6 digits
 *   (auto-submit — the Confirm button stays as the fallback).
 * @param {string} [props.error] Wrong/expired code feedback; drives the
 *   shake (reduced motion: no transform animation, the aria stays).
 * @param {boolean} [props.success] Draws the check state.
 * @param {boolean} [props.disabled]
 * @param {number} [props.length=6]
 */
export default function CodeInput({
  value,
  onChange,
  onComplete,
  error,
  success = false,
  disabled = false,
  length = 6,
}) {
  const boxesRef = useRef([])
  const groupId = useId()
  const digits = value.slice(0, length).padEnd(length, ' ').split('')

  // After an error: clear is the screen's job; here we focus the first box so
  // the retry starts at the beginning. After success: leave focus alone.
  useEffect(() => {
    if (error) boxesRef.current[0]?.focus()
  }, [error])

  /**
   * @param {number} index
   * @param {string} nextDigit
   */
  function setDigit(index, nextDigit) {
    const chars = digits.slice()
    chars[index] = nextDigit || ' '
    onChange(chars.join('').trimEnd())
  }

  /**
   * @param {number} index
   * @param {React.KeyboardEvent<HTMLInputElement>} event
   */
  function handleKeyDown(index, event) {
    const key = event.key
    if (key === 'Backspace' && !digits[index].trim() && index > 0) {
      // Backspace on an empty box steps back and clears there.
      event.preventDefault()
      const chars = digits.slice()
      chars[index - 1] = ' '
      onChange(chars.join('').trimEnd())
      boxesRef.current[index - 1]?.focus()
    }
  }

  /**
   * @param {React.ClipboardEvent<HTMLInputElement>} event
   */
  function handlePaste(event) {
    event.preventDefault()
    const pasted = event.clipboardData
      .getData('text')
      .replace(/\D/g, '')
      .slice(0, length)
    if (!pasted) return
    onChange(pasted)
    const focusIndex = Math.min(pasted.length, length) - 1
    boxesRef.current[focusIndex]?.focus()
  }

  /**
   * @param {number} index
   */
  function handleChange(index) {
    return (event) => {
      const raw = event.target.value
      const typed = raw.replace(/\D/g, '')
      // Typing over a filled box can land as the box's own value or as a
      // forward pair ('39' on '3'); take the last typed digit for this box.
      if (typed.length > 1) {
        const chars = digits.slice()
        for (let offset = 0; offset < typed.length && index + offset < length; offset += 1) {
          chars[index + offset] = typed[offset]
        }
        onChange(chars.join('').trimEnd())
        const next = Math.min(index + typed.length, length - 1)
        boxesRef.current[next]?.focus()
        return
      }
      setDigit(index, typed)
      if (typed && index < length - 1) {
        boxesRef.current[index + 1]?.focus()
      }
    }
  }

  useEffect(() => {
    if (value.length === length && !error && !success) {
      onComplete?.(value)
    }
    // The complete callback must fire on arrival at `length`, not on every
    // render — value/error/success are the full inputs to that condition.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  return (
    <div
      className={`hg-otp${error ? ' hg-otp-error' : ''}${success ? ' hg-otp-success' : ''}`}
      role="group"
      aria-labelledby={`${groupId}-label`}
      onPaste={handlePaste}
    >
      <span id={`${groupId}-label`} className="visually-hidden">
        6-digit code
      </span>
      <div className="d-flex gap-2 justify-content-center">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(el) => {
              boxesRef.current[index] = el
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            maxLength={2}
            className="form-control hg-otp-box text-center"
            value={digit.trim()}
            aria-label={`Digit ${index + 1} of ${length}`}
            aria-invalid={error ? true : undefined}
            data-testid={`otp-box-${index}`}
            disabled={disabled}
            onFocus={(event) => event.target.select()}
            onKeyDown={(event) => handleKeyDown(index, event)}
            onChange={handleChange(index)}
          />
        ))}
      </div>
    </div>
  )
}
