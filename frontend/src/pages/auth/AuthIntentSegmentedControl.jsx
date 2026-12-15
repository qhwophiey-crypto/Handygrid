import { useRef } from 'react'
import Icon from '../../components/common/Icon'

const OPTIONS = [
  { value: 'customer', label: 'Customer', icon: 'person' },
  { value: 'provider', label: 'Provider', icon: 'briefcase' },
]

/**
 * The Customer/Provider segmented control shared by sign-in (login intent)
 * and both sign-up screens (which navigate to the sibling register route).
 * A sliding indicator sits behind the pressed option; each option is a real
 * button (aria-pressed), so Space/Enter work natively and the arrow keys
 * move selection + focus. No destination hint is rendered anywhere — the
 * control only states the choice, never where it leads.
 *
 * @param {object} props
 * @param {'customer' | 'provider'} props.value Currently pressed intent.
 * @param {(intent: 'customer' | 'provider') => void} props.onChange
 * @param {string} [props.ariaLabel] Accessible group name.
 * @param {boolean} [props.disabled]
 */
export default function AuthIntentSegmentedControl({
  value,
  onChange,
  ariaLabel = 'I am signing in as',
  disabled = false,
}) {
  const buttonRefs = useRef([])
  const selectedIndex = Math.max(
    0,
    OPTIONS.findIndex((option) => option.value === value),
  )

  function handleKeyDown(event, index) {
    if (disabled) return
    let nextIndex = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % OPTIONS.length
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + OPTIONS.length) % OPTIONS.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = OPTIONS.length - 1
    }
    if (nextIndex === null) return
    event.preventDefault()
    onChange(OPTIONS[nextIndex].value)
    buttonRefs.current[nextIndex]?.focus()
  }

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      data-testid="auth-intent-segmented"
      style={{
        position: 'relative',
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        background: 'var(--hg-primary-tint)',
        border: '1px solid var(--hg-border)',
        borderRadius: 'var(--hg-radius-full)',
        padding: 'var(--hg-space-1)',
        marginBottom: 'var(--hg-space-4)',
      }}
    >
      <span
        aria-hidden="true"
        data-testid="auth-intent-indicator"
        style={{
          position: 'absolute',
          top: 'var(--hg-space-1)',
          bottom: 'var(--hg-space-1)',
          left: 'var(--hg-space-1)',
          width: 'calc((100% - var(--hg-space-2)) / 2)',
          background: 'var(--hg-surface-raised)',
          border: '1px solid var(--hg-border)',
          borderRadius: 'var(--hg-radius-full)',
          boxShadow: 'var(--hg-shadow-1)',
          transform: `translateX(${selectedIndex * 100}%)`,
          transition:
            'transform var(--hg-motion-normal) var(--hg-ease-out)',
        }}
      />
      {OPTIONS.map((option, index) => {
        const pressed = value === option.value
        return (
          <button
            key={option.value}
            ref={(element) => {
              buttonRefs.current[index] = element
            }}
            type="button"
            data-intent={option.value}
            aria-pressed={pressed}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            style={{
              position: 'relative',
              zIndex: 1,
              border: 0,
              background: 'transparent',
              minHeight: '46px',
              minWidth: 0,
              borderRadius: 'var(--hg-radius-full)',
              fontWeight: 700,
              color: pressed ? 'var(--hg-fg)' : 'var(--hg-fg-muted)',
              display: 'inline-flex',
              gap: 'var(--hg-space-2)',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: disabled ? 'not-allowed' : 'pointer',
            }}
          >
            <Icon name={option.icon} />
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
