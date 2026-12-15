import { useId, useState } from 'react'

/**
 * Password input on the floating-label pattern, with show/hide, an accessible
 * toggle, and (opt-in) a Caps Lock hint — the login bar from the assignment.
 * The placeholder is a single space: Bootstrap floats the label off
 * :placeholder-shown, so a label-text placeholder would render under it.
 *
 * @param {object} props
 * @param {string} props.label Accessible + floating label.
 * @param {string} [props.id] Stable input id (error-summary targets it).
 * @param {string} [props.autoComplete] 'current-password' | 'new-password'.
 * @param {string} [props.error] Field error (linked, announced).
 * @param {boolean} [props.showCapsLockHint=false] Show a hint when Caps Lock
 *   is detected while typing.
 * @param {object} [props.rest] Passed to the input.
 * @returns {JSX.Element}
 */
export default function PasswordField({
  label,
  id,
  autoComplete,
  error,
  showCapsLockHint = false,
  ...rest
}) {
  const [visible, setVisible] = useState(false)
  const [capsLockOn, setCapsLockOn] = useState(false)
  const generatedId = useId()
  const inputId = id ?? generatedId
  const errorId = `${inputId}-error`
  const capsId = `${inputId}-caps`

  const describedBy = [
    capsLockOn && showCapsLockHint ? capsId : null,
    error ? errorId : null,
  ]
    .filter(Boolean)
    .join(' ')

  function handleKeyDown(event) {
    if (showCapsLockHint) {
      setCapsLockOn(event.getModifierState?.('CapsLock') ?? false)
    }
  }

  function handleBlur() {
    setCapsLockOn(false)
  }

  return (
    <div className="hg-field" data-testid="hg-password-field">
      <div className="input-group">
        <span className="form-floating">
          <input
            id={inputId}
            type={visible ? 'text' : 'password'}
            className={`form-control${error ? ' is-invalid' : ''}`}
            placeholder=" "
            autoComplete={autoComplete}
            aria-describedby={describedBy || undefined}
            aria-invalid={error ? true : undefined}
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
            {...rest}
          />
          <label htmlFor={inputId}>{label}</label>
        </span>
        <button
          type="button"
          className="btn hg-password-toggle"
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? <EyeOffGlyph /> : <EyeGlyph />}
        </button>
      </div>
      {capsLockOn && showCapsLockHint ? (
        <div id={capsId} className="form-text">
          Caps Lock is on.
        </div>
      ) : null}
      {error ? (
        <div id={errorId} className="hg-field-error" role="alert">
          {error}
        </div>
      ) : null}
    </div>
  )
}

function EyeGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <path
        d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  )
}

function EyeOffGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <path
        d="M4 4l16 16M9.9 5.9A9.5 9.5 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.4 3.2M6.3 8.3A16.7 16.7 0 0 0 2.5 12S6 18.5 12 18.5c.9 0 1.7-.1 2.5-.4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M9.9 9.9a3.2 3.2 0 0 0 4.4 4.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}
