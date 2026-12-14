/**
 * Live password checklist (ui-spec §4): each rule states met/unmet as the
 * user types, announced politely (no chatter on every keystroke — the ul
 * updates in place and the toggle icons carry the state visually; the
 * container is a labelled region rather than a live region).
 *
 * @param {object} props
 * @param {{ id: string, label: string, met: boolean }[]} props.rules
 *   From `evaluatePassword`.
 * @param {string} [props.title] Checklist heading (visually hidden).
 */
export default function PasswordChecklist({ rules, title = 'Password needs' }) {
  if (!rules.length) return null

  return (
    <div className="hg-password-checklist" aria-label={title}>
      <span className="visually-hidden">{title}</span>
      <ul className="mb-0 list-unstyled d-grid gap-1">
        {rules.map((rule) => (
          <li
            key={rule.id}
            className={`d-flex align-items-start gap-2 ${
              rule.met ? 'hg-rule-met' : 'hg-rule-unmet'
            }`}
          >
            <span
              className="hg-rule-icon"
              aria-hidden="true"
              data-met={rule.met ? 'true' : 'false'}
            >
              {rule.met ? '✓' : '•'}
            </span>
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
