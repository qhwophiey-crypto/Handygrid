import { useRef } from 'react'
import { useNavigate } from 'react-router'

const TABS = [
  { value: 'signin', label: 'Sign in', path: '/auth/login' },
  { value: 'create', label: 'Create account', path: '/auth/register' },
]

/**
 * Unified auth tabs (v6 preview): Sign in | Create account at the top of
 * the auth card, sharing the page's Customer/Provider intent choice below.
 * Each tab is its own route — activating the inactive tab navigates to the
 * sibling route carrying the currently selected intent in router state
 * (`{ intent }`, never the URL), which the destination page preselects.
 * A sliding indicator sits behind the active tab (same shell as
 * AuthIntentSegmentedControl); tabs use roving tabindex with
 * Arrow/Home/End keys moving — and activating — selection, like the
 * preview tablist. No OAuth button lives here: there is no social
 * sign-in backend yet.
 *
 * @param {object} props
 * @param {'signin' | 'create'} props.active Tab for the current route.
 * @param {'customer' | 'provider'} props.intent Intent carried to the sibling route.
 * @param {boolean} [props.disabled]
 */
export default function AuthTabs({ active, intent, disabled = false }) {
  const navigate = useNavigate()
  const tabRefs = useRef([])
  const carriedIntent = intent === 'provider' ? 'provider' : 'customer'
  const activeIndex = active === 'create' ? 1 : 0

  /**
   * Activate a tab: the current tab is a no-op; the inactive one navigates
   * to its route with the intent in router state.
   * @param {number} index
   */
  function activate(index) {
    const tab = TABS[index]
    if (!tab || tab.value === active) return
    navigate(tab.path, { state: { intent: carriedIntent } })
  }

  /**
   * Arrow keys move to (and activate) the other tab; Home/End jump to the
   * first/last tab. Landing on the already-active tab only moves focus.
   * @param {React.KeyboardEvent<HTMLButtonElement>} event
   * @param {number} index
   */
  function handleKeyDown(event, index) {
    if (disabled) return
    let nextIndex = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % TABS.length
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + TABS.length) % TABS.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = TABS.length - 1
    }
    if (nextIndex === null) return
    event.preventDefault()
    if (TABS[nextIndex].value === active) {
      tabRefs.current[nextIndex]?.focus()
      return
    }
    activate(nextIndex)
  }

  return (
    <div
      role="tablist"
      aria-label="Sign in or create an account"
      data-testid="auth-tabs"
      style={{
        position: 'relative',
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        background: 'var(--hg-primary-tint)',
        border: '1px solid var(--hg-border)',
        borderRadius: 'var(--hg-radius-full)',
        padding: 'var(--hg-space-1)',
        marginBottom: 'var(--hg-space-3)',
      }}
    >
      <span
        aria-hidden="true"
        data-testid="auth-tabs-indicator"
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
          transform: `translateX(${activeIndex * 100}%)`,
          transition: 'transform var(--hg-motion-normal) var(--hg-ease-out)',
        }}
      />
      {TABS.map((tab, index) => {
        const selected = tab.value === active
        return (
          <button
            key={tab.value}
            ref={(element) => {
              tabRefs.current[index] = element
            }}
            type="button"
            role="tab"
            id={`hg-auth-tab-${tab.value}`}
            data-auth-tab={tab.value}
            aria-selected={selected}
            aria-controls="auth-form-panel"
            tabIndex={selected ? 0 : -1}
            disabled={disabled}
            onClick={() => activate(index)}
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
              color: selected ? 'var(--hg-fg)' : 'var(--hg-fg-muted)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: disabled ? 'not-allowed' : 'pointer',
            }}
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}
