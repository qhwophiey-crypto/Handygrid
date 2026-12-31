import { useId, useState } from 'react'
import { ChevronDown } from '../common/LucideIcons.jsx'

/**
 * Accessible single-open FAQ accordion for the v7 How It Works page.
 * Native buttons own aria-expanded/aria-controls, and closed panels are
 * hidden from assistive technology with the hidden attribute.
 */
export default function FaqAccordion({ items, defaultOpenIndex = 0 }) {
  const baseId = useId()
  const [openIndex, setOpenIndex] = useState(defaultOpenIndex)

  return (
    <div className="hiw-faq">
      {items.map((item, index) => {
        const open = openIndex === index
        const triggerId = `${baseId}-trigger-${index}`
        const panelId = `${baseId}-panel-${index}`
        return (
          <div key={item.id || index} className={`hiw-faq__item${open ? ' is-open' : ''}`}>
            <h3 className="hiw-faq__heading">
              <button
                type="button"
                id={triggerId}
                className="hiw-faq__trigger"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpenIndex(open ? null : index)}
              >
                <span>{item.question}</span>
                <span className="hiw-faq__icon" aria-hidden="true">
                  <ChevronDown size={18} />
                </span>
              </button>
            </h3>
            <div
              id={panelId}
              className="hiw-faq__panel"
              role="region"
              aria-labelledby={triggerId}
              hidden={!open}
            >
              <p>{item.answer}</p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
