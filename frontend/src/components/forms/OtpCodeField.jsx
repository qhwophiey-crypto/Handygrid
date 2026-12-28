import { useEffect, useId, useRef } from 'react'

/**
 * Single accessible OTP input following modern web guidance: one numeric
 * field with inputmode="numeric", autocomplete="one-time-code", maxlength 6,
 * visible label and hint, paste support, and inline error linked through
 * aria-describedby. Keeps mobile numeric keypads, SMS autofill and WebOTP
 * working (six separate boxes break native one-time-code autofill).
 *
 * @param {object} props
 * @param {string} props.value
 * @param {(code: string) => void} props.onChange
 * @param {string | null} [props.error]
 * @param {boolean} [props.disabled]
 * @param {string} [props.id]
 */
export default function OtpCodeField({
  value,
  onChange,
  error,
  disabled = false,
  id,
}) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const hintId = `${inputId}-hint`
  const errorId = `${inputId}-error`
  const inputRef = useRef(null)

  useEffect(() => {
    if (error) {
      inputRef.current?.focus()
      inputRef.current?.select()
    }
  }, [error])

  function accept(raw) {
    onChange(String(raw ?? '').replace(/\D/g, '').slice(0, 6))
  }

  function handlePaste(event) {
    event.preventDefault()
    accept(event.clipboardData.getData('text'))
  }

  const describedBy = [hintId, error ? errorId : null].filter(Boolean).join(' ')

  return (
    <div className={`hg-field${error ? ' hg-otp-error' : ''}`}>
      <label htmlFor={inputId} className="form-label fw-semibold mb-1">
        6-digit code
      </label>
      <div id={hintId} className="form-text mb-2">
        Enter the 6-digit code we sent you. It expires in 10 minutes.
      </div>
      <input
        ref={inputRef}
        id={inputId}
        name="code"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern={"\\d{6}"}
        maxLength={6}
        placeholder="000000"
        className={`form-control hg-otp-single text-center${error ? ' is-invalid' : ''}`}
        value={value}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        disabled={disabled}
        onPaste={handlePaste}
        onChange={(event) => accept(event.target.value)}
      />
      {error ? (
        <div id={errorId} className="hg-field-error mt-2" role="alert">
          {error}
        </div>
      ) : null}
    </div>
  )
}
