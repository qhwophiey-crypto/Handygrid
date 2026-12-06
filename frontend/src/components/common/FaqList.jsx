/**
 * Owner: Member 2 (Design System)
 * Purpose: Accessible disclosure-style FAQ list (button + region, keyboard operable).
 */
import React, { useId, useState } from 'react';
import Icon from './Icon.jsx';

function FaqItem({ question, answer, defaultOpen }) {
  const [open, setOpen] = useState(Boolean(defaultOpen));
  const baseId = useId();
  const buttonId = `${baseId}-q`;
  const panelId = `${baseId}-a`;

  return (
    <div className="faq-item">
      <h3 className="m-0">
        <button
          id={buttonId}
          type="button"
          className="faq-question"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
        >
          <span>{question}</span>
          <Icon name="chevron-down" />
        </button>
      </h3>
      <div id={panelId} role="region" aria-labelledby={buttonId} hidden={!open} className="faq-answer">
        {typeof answer === 'string' ? <p>{answer}</p> : answer}
      </div>
    </div>
  );
}

export default function FaqList({ items }) {
  return (
    <div>
      {items.map((item, index) => (
        <FaqItem key={item.question} {...item} defaultOpen={index === 0} />
      ))}
    </div>
  );
}
