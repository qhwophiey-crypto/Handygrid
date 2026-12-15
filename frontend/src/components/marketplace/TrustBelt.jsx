/**
 * Owner: Member 3 (Customer UI)
 * Purpose: Home trust-belt marquee (v5 port) — a slow duplicated strip of
 * trust points under the hero. It auto-pauses while the page scrolls and
 * while the belt is offscreen (no manual pause control, per preview):
 * a passive window scroll listener pauses during scroll and resumes
 * shortly after scrolling stops, and an IntersectionObserver pauses it
 * whenever the belt leaves the viewport.
 */
import { useEffect, useRef, useState } from 'react';
import { Clock, Lock, MapPin, MessageSquare, ShieldCheck, Star } from '../common/LucideIcons.jsx';

const TRUST_ITEMS = [
  { label: 'Identity checked providers', Icon: ShieldCheck },
  { label: 'Real job reviews', Icon: Star },
  { label: 'Secure card payments', Icon: Lock },
  { label: 'On time arrivals', Icon: Clock },
  { label: 'In app messaging', Icon: MessageSquare },
  { label: 'Local pros near you', Icon: MapPin },
];

export function TrustBelt() {
  const beltRef = useRef(null);
  const resumeTimerRef = useRef(null);
  const [isScrolling, setIsScrolling] = useState(false);
  const [isOffscreen, setIsOffscreen] = useState(false);
  const paused = isScrolling || isOffscreen;

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolling(true);
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = setTimeout(() => setIsScrolling(false), 200);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const node = beltRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => setIsOffscreen(!entry.isIntersecting));
      },
      { threshold: 0 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={beltRef}
      aria-label="Trust points"
      className="hg-trust-belt border-bottom"
    >
      <div className={`hg-marquee${paused ? ' hg-marquee-is-paused' : ''}`}>
        <div className="hg-marquee-track">
          {[0, 1].map((copy) => (
            <div key={copy} className="d-flex" aria-hidden={copy === 1 || undefined}>
              {TRUST_ITEMS.map(({ label, Icon }) => (
                <span key={label} className="hg-trust-item">
                  <Icon size={18} aria-hidden="true" />
                  <span>{label}</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default TrustBelt;
