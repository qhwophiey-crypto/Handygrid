import { useId } from 'react'

/**
 * Shared text field on Bootstrap's floating-label pattern (the assignment's
 * form-craft bar: floating labels, inline validation, correct autocomplete and
 * inputmode, errors linked with aria-describedby + role="alert"). The
 * placeholder is a single space: Bootstrap floats the label off
 * :placeholder-shown, so a label-text placeholder would render under it.
 *
 * @param {object} props
 * @param {string} props.label Accessible label, also the floating label text.
 * @param {string} [props.id] Stable input id (an error summary can target it);
 *   defaults to a generated id.
 * @param {string} [props.name] Input name; defaults to a slug of the label.
 * @param {string} [props.type='text'] Input type (email, tel, text, ...).
 * @param {string} [props.autoComplete] e.g. 'username', 'email', 'tel',
 *   'given-name', 'family-name', 'one-time-code'.
 * @param {string} [props.inputMode] e.g. 'email', 'tel', 'numeric'.
 * @param {string} [props.hint] Optional helper text (aria-describedby).
 * @param {string} [props.error] Field error; renders linked, announced.
 * @param {Function} [props.onChange] Standard change handler.
 * @param {boolean} [props.required] Marks + announces required.
 * @param {object} [props.rest] Everything else passes to the input.
 * @returns {JSX.Element}
 */
export default function FloatingLabelField({
  label,
  id,
  name,
  type = 'text',
  autoComplete,
  inputMode,
  hint,
  error,
  onChange,
  required = false,
  ...rest
}) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const hintId = `${inputId}-hint`
  const errorId = `${inputId}-error`
  const describedBy = [hint ? hintId : null, error ? errorId : null]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="hg-field">
      <div className="form-floating">
        <input
          id={inputId}
          name={name ?? label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}
          type={type}
          className={`form-control${error ? ' is-invalid' : ''}`}
          placeholder=" "
          autoComplete={autoComplete}
          inputMode={inputMode}
          aria-describedby={describedBy || undefined}
          aria-invalid={error ? true : undefined}
          required={required}
          onChange={onChange}
          {...rest}
        />
        <label htmlFor={inputId}>
          {label}
          {required ? (
            <span aria-hidden="true"> *</span>
          ) : null}
        </label>
      </div>
      {hint ? (
        <div id={hintId} className="form-text">
          {hint}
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
