import { useNavigate } from 'react-router'
import usePageMeta from '../../hooks/usePageMeta'
import TrustAndProviderSections from '../../components/marketplace/TrustAndProviderSections.jsx'
import Reveal from '../../components/Reveal.jsx'

export default function ForProvidersPage() {
  usePageMeta({
    title: 'For Providers: Grow Your Trade Across Takoradi, Sekondi & Tarkwa',
    description:
      'Receive verified customer bookings, build a trusted reputation, and get paid promptly via Mobile Money or bank transfer on HANDY GRID.',
  })

  const navigate = useNavigate()

  return (
    <>
      <section className="hero-blue-canvas py-5 text-white">
        <div className="container-xl px-3 px-lg-4">
          <p className="small fw-semibold text-hg-blue-light mb-2">
            For Skilled Artisans & Specialists
          </p>
          <h1 className="font-display h1 fw-bold text-white hg-max-w-lg mb-3">
            Grow Your Trade Across Takoradi, Sekondi & Tarkwa
          </h1>
          <p className="text-hg-ice hg-max-w-md mb-0">
            Receive verified customer bookings, build a trusted reputation, and get paid promptly via Mobile Money or bank transfer.
          </p>
        </div>
      </section>
      <Reveal>
        <TrustAndProviderSections
          onOpenProviderApply={() => navigate('/auth/register/provider')}
        />
      </Reveal>
    </>
  )
}
