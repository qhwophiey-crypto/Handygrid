import usePageMeta from '../../hooks/usePageMeta'
import HowItWorksSection from '../../components/marketplace/HowItWorksSection.jsx'
import Reveal from '../../components/Reveal.jsx'

export default function HowItWorksPage() {
  usePageMeta({
    title: 'How HANDY GRID Works in Takoradi',
    description:
      'Learn how to find verified local professionals, compare profiles, and book securely with Mobile Money escrow on HANDY GRID.',
  })

  return (
    <>
      <section className="hero-blue-canvas py-5 text-white">
        <div className="container-xl px-3 px-lg-4">
          <p className="small fw-semibold text-hg-blue-light mb-2">
            Booking & Escrow Guide
          </p>
          <h1 className="font-display h1 fw-bold text-white mb-0">
            How HANDY GRID Works in Takoradi
          </h1>
        </div>
      </section>
      <Reveal>
        <HowItWorksSection standalone />
      </Reveal>
    </>
  )
}
