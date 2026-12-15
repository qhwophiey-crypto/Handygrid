import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import Icon from './common/Icon'
import { navFromRegistry, navTarget } from '../portals/navFromRegistry'

/**
 * Command palette (Ctrl/Cmd+K): fuzzy-searches the current portal's
 * registry nav entries and jumps to the chosen page. Self-contained —
 * the trigger button, the global shortcut and the dialog all live here,
 * so each portal shell only renders <CommandPalette entries basePath />.
 * Entries are { path, nav: { label } } (route-only entries with nav: null
 * are excluded by navFromRegistry). No pause/stop control is offered.
 */

// Subsequence fuzzy match: every query char must appear in order; a
// contiguous substring scores higher so exact-ish matches surface first.
function fuzzyScore(query, label) {
  const q = query.trim().toLowerCase()
  const text = label.toLowerCase()
  if (!q) return 0
  if (text.includes(q)) return 100 - text.indexOf(q)
  let qi = 0
  for (let i = 0; i < text.length && qi < q.length; i += 1) {
    if (text[i] === q[qi]) qi += 1
  }
  return qi === q.length ? 1 : -1
}

export default function CommandPalette({
  entries = [],
  basePath = '',
  triggerClassName = '',
  triggerLabel = 'Search',
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const triggerRef = useRef(null)
  const inputRef = useRef(null)
  const navigate = useNavigate()
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const listboxId = `${uid}-listbox`
  const optionId = (index) => `${uid}-option-${index}`

  const items = useMemo(() => {
    const navItems = navFromRegistry(entries).map((entry) => ({
      label: entry.nav.label,
      path: navTarget(basePath, entry.path),
    }))
    const dashboardAlias = { label: 'Go to Dashboard', path: basePath }
    const hasDashboard = navItems.some(
      (item) =>
        item.label.toLowerCase() === 'dashboard' && item.path === basePath,
    )
    return hasDashboard ? navItems : [...navItems, dashboardAlias]
  }, [entries, basePath])

  const filtered = useMemo(() => {
    if (!query.trim()) return items
    return items
      .map((item, index) => ({ item, index, score: fuzzyScore(query, item.label) }))
      .filter((entry) => entry.score >= 0)
      .sort((a, b) => b.score - a.score || a.index - b.index)
      .map((entry) => entry.item)
  }, [items, query])

  // Ctrl/Cmd+K toggles the palette from anywhere in the portal.
  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((value) => !value)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (open) {
      setQuery('')
      setActiveIndex(0)
      // Focus after paint so the combobox receives Arrow/Enter keys.
      const frame = requestAnimationFrame(() => inputRef.current?.focus())
      return () => cancelAnimationFrame(frame)
    }
    return undefined
  }, [open])

  const close = () => {
    setOpen(false)
    triggerRef.current?.focus()
  }

  const select = (item) => {
    setOpen(false)
    if (item?.path) navigate(item.path)
  }

  const onInputKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((value) =>
        filtered.length ? (value + 1) % filtered.length : 0,
      )
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((value) =>
        filtered.length
          ? (value - 1 + filtered.length) % filtered.length
          : 0,
      )
    } else if (event.key === 'Enter') {
      event.preventDefault()
      select(filtered[activeIndex] || filtered[0])
    }
  }

  const clampActive = (index) =>
    filtered.length ? Math.min(Math.max(index, 0), filtered.length - 1) : 0

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`hg-command-trigger${triggerClassName ? ` ${triggerClassName}` : ''}`}
        aria-label="Open command palette"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Icon name="search" />
        <span className="hg-command-trigger-label">{triggerLabel}</span>
        <span className="hg-command-kbd-group" aria-hidden="true">
          <kbd className="hg-command-kbd">Ctrl</kbd>
          <kbd className="hg-command-kbd">K</kbd>
        </span>
      </button>

      {open && (
        <div
          className="hg-command-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) close()
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            className="hg-command-dialog"
          >
            <div className="hg-command-input-row">
              <Icon name="search" />
              <input
                ref={inputRef}
                type="text"
                role="combobox"
                aria-expanded={filtered.length > 0}
                aria-controls={listboxId}
                aria-activedescendant={
                  filtered.length ? optionId(clampActive(activeIndex)) : undefined
                }
                aria-autocomplete="list"
                aria-label="Search pages"
                className="hg-command-input"
                placeholder="Search pages…"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value)
                  setActiveIndex(0)
                }}
                onKeyDown={onInputKeyDown}
              />
              <kbd className="hg-command-kbd" aria-hidden="true">
                ESC
              </kbd>
            </div>

            {filtered.length > 0 ? (
              <ul role="listbox" id={listboxId} className="hg-command-list">
                {filtered.map((item, index) => (
                  <li
                    key={`${item.path}:${item.label}`}
                    id={optionId(index)}
                    role="option"
                    aria-selected={index === clampActive(activeIndex)}
                    className={`hg-command-option${index === clampActive(activeIndex) ? ' is-active' : ''}`}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => select(item)}
                  >
                    <Icon name="arrow-right" />
                    <span>{item.label}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="hg-command-empty">No pages match “{query}”.</p>
            )}
            <p className="hg-command-hint">
              Use the arrow keys to move, Enter to open, Escape to close.
            </p>
          </div>
        </div>
      )}
    </>
  )
}
