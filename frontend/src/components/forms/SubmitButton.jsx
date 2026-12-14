/**
 * Submit button: spinner + disabled while submitting, aria-busy, double-submit
 * protection (assignment form-craft bar). The accessible name stays stable
 * while loading (spinner is aria-hidden), so screen readers and tests see the
 * same button the whole time.
 *
 * @param {object} props
 * @param {boolean} [props.loading=false] Disabled + spinner + aria-busy.
 * @param {boolean} [props.disabled=false] Hard disable (e.g. form invalid).
 * @param {'submit'|'button'|'reset'} [props.type='submit']
 * @param {string} [props.variant='primary'] Bootstrap variant class.
 * @param {object} [props.rest]
 * @returns {JSX.Element}
 */
export default function SubmitButton({
  loading = false,
  disabled = false,
  type = 'submit',
  variant = 'primary',
  children,
  ...rest
}) {
  const isDisabled = disabled || loading
  return (
    <button
      type={type}
      className={`btn btn-${variant} hg-submit`}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? (
        <span className="spinner-border spinner-border-sm hg-spinner" aria-hidden="true" />
      ) : null}
      <span>{children}</span>
    </button>
  )
}
