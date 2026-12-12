/**
 * Owner: Member 2 (Design System)
 * Purpose: Sets the document title and meta description for each page.
 */
import { useEffect } from 'react';
import { siteConfig } from '../data/siteConfig.js';

function setMeta(selector, attr, value) {
  if (!value) return;
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    const [key, val] = attr;
    el.setAttribute(key, val);
    document.head.appendChild(el);
  }
  el.setAttribute('content', value);
}

export default function usePageMeta({ title, description }) {
  useEffect(() => {
    const fullTitle = title ? `${title} | ${siteConfig.name}` : `${siteConfig.name} — ${siteConfig.tagline}`;
    document.title = fullTitle;
    setMeta('meta[name="description"]', ['name', 'description'], description);
    setMeta('meta[property="og:title"]', ['property', 'og:title'], fullTitle);
    setMeta('meta[property="og:description"]', ['property', 'og:description'], description);
  }, [title, description]);
}
