import { useEffect, useRef } from 'react'

/**
 * Error summary (assignment feedback system): takes focus on a failed submit
 * and lists every fixable field, each entry a button that moves focus to the
 * offending input. Keyboard users land on the problem first, not lost in the
 * form. Rendered only when there is at least one error.
 *
 * @param {object} props
 * @param {{ field: string, message: string, targetId?: string }[]} props.errors
 *   Field errors: `targetId` is the DOM id of the input to focus.
 * @param {string} [props.title] Defaults to "Fix these to continue".
 */
export default function ErrorSummary({ errors, title = 'Fix these to continue' }) {
  const ref = useRef(null)

  useEffect(() => {
    if (errors.length > 0) ref.current?.focus()
  }, [errors])

  if (errors.length === 0) return null

  return (
    <div
      ref={ref}
      className="alert alert-danger hg-error-summary"
      role="alert"
      tabIndex={-1}
    >
      <p className="fw-semibold mb-2">{title}</p>
      <ul className="mb-0">
        {errors.map((error) => (
          <li key={`${error.field}-${error.message}`}>
            {error.targetId ? (
              <button
                type="button"
                className="hg-summary-link"
                onClick={() => document.getElementById(error.targetId)?.focus()}
              >
                {error.message}
              </button>
            ) : (
              error.message
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
