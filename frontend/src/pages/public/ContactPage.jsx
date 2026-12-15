import { Link } from 'react-router'
import Icon from '../../components/common/Icon'
import usePageMeta from '../../hooks/usePageMeta'
import { siteConfig } from '../../data/siteConfig'
import Reveal from '../../components/Reveal.jsx'

const SUPPORT_EMAIL = siteConfig.contact.email || 'support@handygrid.com'
const SUPPORT_ADDRESS = siteConfig.contact.address || 'Handy Grid, Accra, Ghana'
const SUPPORT_HOURS = siteConfig.contact.hours || 'We reply within 2 business days.'
const SUPPORT_PHONE = siteConfig.contact.phone

export default function ContactPage() {
  usePageMeta({
    title: 'Get in Touch With HANDY GRID Takoradi',
    description:
      'Need assistance with a booking, provider verification, or partnership across Sekondi-Takoradi? Contact our local support desk.',
  })

  return (
    <>
      <section className="hero-blue-canvas py-5 text-white">
        <div className="container-xl px-3 px-lg-4">
          <p className="small fw-semibold text-hg-blue-light mb-2">
            Takoradi Support Desk
          </p>
          <h1 className="font-display h1 fw-bold text-white hg-max-w-lg mb-3">
            Get in Touch With HANDY GRID Takoradi
          </h1>
          <p className="text-hg-ice hg-max-w-md mb-0">
            Need assistance with a booking, provider verification, or partnership across Sekondi-Takoradi? Our local team responds promptly.
          </p>
        </div>
      </section>

      <Reveal>
      <section className="section-blue-tint py-5">
        <div className="container-xl px-3 px-lg-4">
          <div className="row g-4">
            <div className="col-md-4">
              <div className="hg-card p-4 h-100">
                <Icon name="envelope" />
                <h2 className="h5 mt-3 mb-2">Email support</h2>
                <p className="text-muted mb-3">
                  <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
                </p>
                <a
                  href={`mailto:${SUPPORT_EMAIL}?subject=Handy%20Grid%20support`}
                  className="btn btn-primary btn-sm"
                >
                  Email us
                </a>
              </div>
            </div>
            <div className="col-md-4">
              <div className="hg-card p-4 h-100">
                <Icon name="geo-alt" />
                <h2 className="h5 mt-3 mb-2">Office</h2>
                <p className="text-muted mb-0">{SUPPORT_ADDRESS}</p>
                {SUPPORT_PHONE && <p className="text-muted mt-2 mb-0">{SUPPORT_PHONE}</p>}
              </div>
            </div>
            <div className="col-md-4">
              <div className="hg-card p-4 h-100">
                <Icon name="clock" />
                <h2 className="h5 mt-3 mb-2">Support hours</h2>
                <p className="text-muted mb-0">{SUPPORT_HOURS}</p>
              </div>
            </div>
          </div>

          <div className="hg-card p-4 mt-4">
            <h2 className="h5 mb-2">Before you write</h2>
            <p className="text-muted mb-3">
              Many questions are covered on the How It Works page. Signed-in customers can also
              manage bookings from their dashboard.
            </p>
            <div className="d-flex flex-wrap gap-2">
              <Link to="/how-it-works" className="btn btn-outline-primary">How It Works</Link>
              <Link to="/services" className="btn btn-outline-primary">Browse services</Link>
              <Link to="/auth/login" className="btn btn-primary">Sign in</Link>
            </div>
          </div>
        </div>
      </section>
      </Reveal>
    </>
  )
}
