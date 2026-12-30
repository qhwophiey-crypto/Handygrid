/**
 * Quiet value strip under the trust belt: three short claims with icons,
 * no invented numbers.
 */
import { Clock, MapPin, ShieldCheck } from '../common/LucideIcons.jsx'
import Reveal from './Reveal.jsx'

const VALUES = [
  {
    Icon: ShieldCheck,
    title: 'Approved before they arrive',
    text: 'Providers are identity-checked and reviewed after every completed job.',
  },
  {
    Icon: Clock,
    title: 'Arrivals you can follow',
    text: 'Live tracking shows when your provider sets off and when to expect them.',
  },
  {
    Icon: MapPin,
    title: 'Local to the Western Region',
    text: 'Built for Takoradi, Sekondi, Tarkwa and the communities around them.',
  },
]

export default function ValueStrip() {
  return (
    <div
      className="ln-wrap"
      style={{ marginTop: 'calc(var(--ln-section-y) * -0.45)' }}
      role="region"
      aria-labelledby="ln-values-title"
    >
      <h2 id="ln-values-title" className="visually-hidden">
        Why book through HandyGrid
      </h2>
      <div className="ln-values">
        {VALUES.map(({ Icon, title, text }, i) => (
          <Reveal key={title} className="ln-value" delay={i * 90}>
            <span className="ln-value__icon" aria-hidden="true">
              <Icon size={20} />
            </span>
            <h3>{title}</h3>
            <p>{text}</p>
          </Reveal>
        ))}
      </div>
    </div>
  )
}
