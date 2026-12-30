import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import LandingHero from '../../components/landing/LandingHero.jsx'
import TrustBelt from '../../components/marketplace/TrustBelt.jsx'
import ValueStrip from '../../components/landing/ValueStrip.jsx'
import StepsPath from '../../components/landing/StepsPath.jsx'
import TrustBento from '../../components/landing/TrustBento.jsx'
import CategoryGrid from '../../components/landing/CategoryGrid.jsx'
import ProviderCta from '../../components/landing/ProviderCta.jsx'
import FinalCta from '../../components/landing/FinalCta.jsx'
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
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedLocation, setSelectedLocation] = useState(DEFAULT_LOCALITY)
  const [categories, setCategories] = useState([])
  const [categoryStatus, setCategoryStatus] = useState('loading')
  const [categoryError, setCategoryError] = useState(null)
  const [retryCount, setRetryCount] = useState(0)
  const searchInputRef = useRef(null)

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
    <main id="main" className="ln-page">
      <LandingHero
        searchQuery={searchQuery}
        selectedLocation={selectedLocation}
        onSearchQueryChange={setSearchQuery}
        onLocationChange={setSelectedLocation}
        onSubmitSearch={handleSearchSubmit}
        searchInputRef={searchInputRef}
      />

      <TrustBelt />
      <ValueStrip />

      <StepsPath />
      <TrustBento />
      <CategoryGrid
        categories={categories}
        status={categoryStatus}
        error={categoryError}
        onRetry={() => setRetryCount((count) => count + 1)}
      />
      <ProviderCta />
      <FinalCta categoryCount={categories.length} />
    </main>
  )
}
