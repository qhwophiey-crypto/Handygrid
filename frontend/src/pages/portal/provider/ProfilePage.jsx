import { useState } from 'react'
import usePageMeta from '../../../hooks/usePageMeta'
import Icon from '../../../components/common/Icon'
import { useAuth } from '../../../context/AuthContext'
import { INITIAL_PROVIDER_PROFILE } from '../../../data/providerDashboardData'

export default function ProfilePage() {
  usePageMeta({
    title: 'Provider Profile — HANDY GRID',
    description: 'Edit your public HandyGrid provider profile and service areas.',
  })

  const { user } = useAuth()
  const [profile, setProfile] = useState({
    ...INITIAL_PROVIDER_PROFILE,
    displayName:
      user?.displayName ||
      [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
      INITIAL_PROVIDER_PROFILE.displayName,
  })
  const [areasText, setAreasText] = useState(INITIAL_PROVIDER_PROFILE.serviceAreas.join(', '))
  const [saved, setSaved] = useState(false)

  const handleSubmit = (e) => {
    e.preventDefault()
    setProfile((prev) => ({
      ...prev,
      serviceAreas: areasText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    }))
    setSaved(true)
  }

  return (
    <section className="hg-provider-panel">
      <h2 className="h5 fw-bold mb-3">Public business & trade details</h2>

      {saved && (
        <div className="alert alert-success py-2 small" role="status">
          <Icon name="check-circle" className="me-2" />
          Provider profile changes saved.
        </div>
      )}

      <form onSubmit={handleSubmit} className="row g-3">
        <div className="col-12 col-md-6">
          <label className="form-label" htmlFor="prof-name">
            Display / business name
          </label>
          <input
            id="prof-name"
            type="text"
            className="form-control"
            value={profile.displayName}
            onChange={(e) => {
              setSaved(false)
              setProfile((p) => ({ ...p, displayName: e.target.value }))
            }}
          />
        </div>

        <div className="col-12 col-md-3">
          <label className="form-label" htmlFor="prof-type">
            Provider type
          </label>
          <select
            id="prof-type"
            className="form-select"
            value={profile.providerType}
            onChange={(e) => {
              setSaved(false)
              setProfile((p) => ({ ...p, providerType: e.target.value }))
            }}
          >
            <option value="INDIVIDUAL">Individual</option>
            <option value="BUSINESS">Business</option>
          </select>
        </div>

        <div className="col-12 col-md-3">
          <label className="form-label" htmlFor="prof-exp">
            Years of experience
          </label>
          <input
            id="prof-exp"
            type="number"
            min="0"
            className="form-control"
            value={profile.yearsExperience}
            onChange={(e) => {
              setSaved(false)
              setProfile((p) => ({ ...p, yearsExperience: Number(e.target.value) || 0 }))
            }}
          />
        </div>

        <div className="col-12">
          <label className="form-label" htmlFor="prof-headline">
            Headline
          </label>
          <input
            id="prof-headline"
            type="text"
            className="form-control"
            value={profile.headline}
            onChange={(e) => {
              setSaved(false)
              setProfile((p) => ({ ...p, headline: e.target.value }))
            }}
          />
        </div>

        <div className="col-12">
          <label className="form-label" htmlFor="prof-bio">
            About your work
          </label>
          <textarea
            id="prof-bio"
            rows={3}
            className="form-control"
            value={profile.bio}
            onChange={(e) => {
              setSaved(false)
              setProfile((p) => ({ ...p, bio: e.target.value }))
            }}
          />
        </div>

        <div className="col-12">
          <label className="form-label" htmlFor="prof-areas">
            Service areas (comma-separated)
          </label>
          <input
            id="prof-areas"
            type="text"
            className="form-control"
            value={areasText}
            onChange={(e) => {
              setSaved(false)
              setAreasText(e.target.value)
            }}
          />
        </div>

        <div className="col-12">
          <div className="form-check form-switch">
            <input
              id="prof-emergency"
              className="form-check-input"
              type="checkbox"
              checked={profile.emergencyAvailable}
              onChange={(e) => {
                setSaved(false)
                setProfile((p) => ({ ...p, emergencyAvailable: e.target.checked }))
              }}
            />
            <label className="form-check-label" htmlFor="prof-emergency">
              Available for same-day / emergency call-outs
            </label>
          </div>
        </div>

        <div className="col-12 d-flex justify-content-end">
          <button type="submit" className="btn btn-primary">
            Save profile
          </button>
        </div>
      </form>
    </section>
  )
}
