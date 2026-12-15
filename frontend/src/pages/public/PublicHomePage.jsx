import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import HeroSection from '../../components/marketplace/HeroSection.jsx'
import TrustBelt from '../../components/marketplace/TrustBelt.jsx'
import Reveal from '../../components/Reveal.jsx'
import { ArrowRight } from '../../components/common/LucideIcons.jsx'
import Icon from '../../components/common/Icon'
import usePageMeta from '../../hooks/usePageMeta'
import { DEFAULT_LOCALITY } from '../../data/marketplaceData.js'
import { fetchCategories } from '../../services/catalogService'

export default function PublicHomePage() {
  usePageMeta({
    title: 'Trusted Local Service Professionals in Takoradi & Environs',
    description:
      'Find verified plumbers, electricians, cleaners, mechanics, stylists, tutors, and caterers across Takoradi, Sekondi, Anaji, and surrounding environs.',
  })

  const navigate = useNavigate()
  const searchInputRef = useRef(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedLocation, setSelectedLocation] = useState(DEFAULT_LOCALITY)
  const [categories, setCategories] = useState([])
  const [categoryStatus, setCategoryStatus] = useState('loading')
  const [categoryError, setCategoryError] = useState(null)
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    setCategoryStatus('loading')
    setCategoryError(null)

    fetchCategories({ signal: controller.signal })
      .then((list) => {
        if (active) {
          setCategories(Array.isArray(list) ? list : [])
          setCategoryStatus('ready')
        }
      })
      .catch((requestError) => {
        if (active) {
          setCategoryError(requestError)
          setCategoryStatus('error')
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [retryCount])

  function handleSearchSubmit() {
    const params = new URLSearchParams()
    const q = searchQuery.trim()
    if (q) params.set('q', q)
    const location = selectedLocation.trim()
    if (location && location !== DEFAULT_LOCALITY) params.set('location', location)
    const query = params.toString()
    navigate(query ? `/services?${query}` : '/services')
  }

  return (
    <>
      <HeroSection
        searchQuery={searchQuery}
        selectedLocation={selectedLocation}
        onSearchQueryChange={setSearchQuery}
        onLocationChange={setSelectedLocation}
        onSubmitSearch={handleSearchSubmit}
        searchInputRef={searchInputRef}
      />

      <TrustBelt />

      <Reveal>
      <section className="section-blue-tint py-5 border-bottom">
        <div className="container-xl px-3 px-lg-4 py-lg-4">
          <div className="mb-4 mb-lg-5">
            <h2 className="font-display h2 fw-bold text-hg-navy mb-2">
              Popular Service Categories
            </h2>
            <p className="text-body mb-0">
              Select a category to browse vetted professionals available in your neighbourhood today.
            </p>
          </div>

          {categoryStatus === 'loading' && (
            <p role="status" aria-busy="true">Loading categories…</p>
          )}

          {categoryStatus === 'error' && (
            <div className="state-panel" role="alert">
              <h3 className="h5">We could not load categories</h3>
              <p className="text-muted">
                {categoryError?.message || 'Categories could not be loaded.'}
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setRetryCount((count) => count + 1)}
              >
                Try again
              </button>
            </div>
          )}

          {categoryStatus === 'ready' && categories.length === 0 && (
            <div className="state-panel">
              <h3 className="h5">No categories yet</h3>
              <p className="text-muted mb-0">Service categories will appear here once they are published.</p>
            </div>
          )}

          {categoryStatus === 'ready' && categories.length > 0 && (
            <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-4 g-4">
              {categories.map((category) => (
                <div key={category.slug || category.id} className="col">
                  <Link
                    to={`/services?category=${encodeURIComponent(category.slug)}`}
                    className="hg-card hg-card-interactive w-100 h-100 text-start p-4 d-flex flex-column text-decoration-none"
                  >
                    <div>
                      <span className="icon-tile" aria-hidden="true">
                        <Icon name={category.icon || 'briefcase'} />
                      </span>
                      <h3 className="mt-3 font-display h5 fw-semibold text-hg-navy mb-2">
                        {category.name}
                      </h3>
                      {category.description && (
                        <p className="small text-secondary lh-base mb-0">{category.description}</p>
                      )}
                      {Array.isArray(category.examples) && category.examples.length > 0 && (
                        <p className="small text-secondary lh-base mt-2 mb-0">
                          {category.examples.slice(0, 3).join(' · ')}
                        </p>
                      )}
                    </div>
                    <span className="fw-semibold text-hg-blue mt-3 pt-3 border-top border-light-subtle d-block small">
                      Explore
                    </span>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
      </Reveal>

      <Reveal>
      <section className="py-5 bg-white">
        <div className="container-xl px-3 px-lg-4">
          <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-4 bg-hg-soft border border-hg-blue rounded-4 p-4 p-md-5">
            <div>
              <h2 className="font-display h4 fw-bold text-hg-navy mb-1">
                Ready to Browse Verified Professionals in Takoradi?
              </h2>
              <p className="small text-secondary mb-0">
                {categories.length > 0
                  ? `Explore ${categories.length} local trades or check how our Mobile Money escrow booking works.`
                  : 'Explore local trades or check how our Mobile Money escrow booking works.'}
              </p>
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={() => navigate('/services')}
                className="btn hg-btn-primary d-inline-flex align-items-center gap-2 px-4 py-2 text-nowrap"
              >
                <span>Explore Professionals</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/how-it-works')}
                className="btn hg-btn-outline px-4 py-2 text-nowrap"
              >
                How It Works
              </button>
            </div>
          </div>
        </div>
      </section>
      </Reveal>
    </>
  )
}
