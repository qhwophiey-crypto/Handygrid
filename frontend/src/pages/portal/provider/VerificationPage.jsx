import { useState } from 'react'
import usePageMeta from '../../../hooks/usePageMeta'
import Icon from '../../../components/common/Icon'
import { useAuth } from '../../../context/AuthContext'
import { INITIAL_VERIFICATION_DOCS } from '../../../data/providerDashboardData'

const DOC_BADGES = {
  VERIFIED: { label: 'Verified', pill: 'is-completed' },
  UNDER_REVIEW: { label: 'Under review', pill: 'is-pending' },
  REQUIRED: { label: 'Required', pill: 'is-cancelled' },
}

export default function VerificationPage() {
  usePageMeta({
    title: 'Provider Verification — HANDY GRID',
    description: 'Upload your Ghana Card and trade documents for HandyGrid verification.',
  })

  const { user } = useAuth()
  const [docs, setDocs] = useState(INITIAL_VERIFICATION_DOCS)
  const verificationStatus = user?.providerVerificationStatus || 'SUBMITTED'

  const handleFilePick = (id, file) => {
    if (!file) return
    setDocs((prev) =>
      prev.map((doc) =>
        doc.id === id
          ? {
              ...doc,
              status: 'UNDER_REVIEW',
              fileName: file.name,
              updatedAt: 'Just now',
            }
          : doc,
      ),
    )
  }

  return (
    <div className="d-flex flex-column gap-4">
      <section className="hg-provider-panel d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <h2 className="h5 fw-bold mb-1">Verification status: {verificationStatus}</h2>
          <p className="text-secondary small mb-0">
            Verified providers receive the HandyGrid badge and appear higher in customer search
            results across Takoradi & environs.
          </p>
        </div>
        <span className="hg-provider-pill is-confirmed">
          <Icon name="shield-check" />
          {docs.filter((d) => d.status === 'VERIFIED').length} of {docs.length} verified
        </span>
      </section>

      <div className="d-flex flex-column gap-3">
        {docs.map((doc) => {
          const badge = DOC_BADGES[doc.status] || DOC_BADGES.REQUIRED
          return (
            <section
              key={doc.id}
              className="hg-provider-panel d-flex flex-wrap align-items-center justify-content-between gap-3"
            >
              <div>
                <div className="d-flex align-items-center gap-2 mb-1">
                  <h3 className="h6 fw-bold mb-0">{doc.title}</h3>
                  <span className={`hg-provider-pill ${badge.pill}`}>{badge.label}</span>
                </div>
                <p className="small text-secondary mb-1">{doc.description}</p>
                {doc.fileName && (
                  <div className="small text-hg-blue">
                    <Icon name="file-earmark-check" className="me-1" />
                    {doc.fileName} {doc.updatedAt ? `· Updated ${doc.updatedAt}` : ''}
                  </div>
                )}
              </div>

              <label className="btn btn-outline-primary btn-sm mb-0">
                <Icon name="upload" className="me-1" />
                {doc.fileName ? 'Replace file' : 'Upload document'}
                <input
                  type="file"
                  className="d-none"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => handleFilePick(doc.id, e.target.files?.[0])}
                />
              </label>
            </section>
          )
        })}
      </div>
    </div>
  )
}
