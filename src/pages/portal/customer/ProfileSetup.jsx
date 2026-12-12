import { useEffect, useState } from 'react'
import { Alert, Button, Card } from 'react-bootstrap'
import { useNavigate } from 'react-router'
import { useAuth } from '../../../context/AuthContext'
import {
  createAddress,
  fetchAddresses,
  updateProfile,
  uploadPhoto,
} from '../../../services/accountService'
import AddressFields from '../../../components/account/AddressFields'
import ChangeIdentifierForm from '../../../components/account/ChangeIdentifierForm'
import PhotoCropper from '../../../components/account/PhotoCropper'
import FloatingLabelField from '../../../components/forms/FloatingLabelField'
import SubmitButton from '../../../components/forms/SubmitButton'
import { blankAddress } from '../../../features/account/addressForm'
import { isProfileComplete } from '../../../features/account/completeness'

/**
 * Profile setup (flow 7): the post-verification wizard — photo, name,
 * phone, default address. Every step is skippable (the flow says customers
 * get a completeness indicator instead of a wall; provider basics belong to
 * /provider/profile, that slice's call). The wizard never blocks the shell:
 * "Skip for now" lands in /app, and the completeness nudge stays honest
 * about what is missing.
 */
const STEPS = [
  { id: 'photo', label: 'Photo' },
  { id: 'name', label: 'Your name' },
  { id: 'phone', label: 'Phone' },
  { id: 'address', label: 'Default address' },
]

export default function ProfileSetup() {
  const { user, reloadUser } = useAuth()
  const navigate = useNavigate()
  const [index, setIndex] = useState(0)
  const [addresses, setAddresses] = useState([])
  const [cropperOpen, setCropperOpen] = useState(false)
  const [firstName, setFirstName] = useState(user?.firstName ?? '')
  const [lastName, setLastName] = useState(user?.lastName ?? '')
  const [namesSaving, setNamesSaving] = useState(false)
  const [namesError, setNamesError] = useState(null)
  const [addressDraft, setAddressDraft] = useState(blankAddress())
  const [addressSaving, setAddressSaving] = useState(false)
  const [addressError, setAddressError] = useState(null)

  useEffect(() => {
    let alive = true
    fetchAddresses()
      .then((list) => alive && setAddresses(list))
      .catch(() => alive && setAddresses([]))
    return () => {
      alive = false
    }
  }, [])

  if (!user) return null

  const step = STEPS[index]
  const hasDefaultAddress = addresses.some((a) => a.isDefault)
  const complete = isProfileComplete(user, addresses)

  function next() {
    if (index < STEPS.length - 1) setIndex(index + 1)
    else navigate('/app')
  }

  async function saveNames(event) {
    event.preventDefault()
    setNamesError(null)
    setNamesSaving(true)
    try {
      await updateProfile({ firstName: firstName.trim(), lastName: lastName.trim() })
      await reloadUser()
      next()
    } catch (error) {
      setNamesError(error)
    } finally {
      setNamesSaving(false)
    }
  }

  async function saveAddress(draft) {
    setAddressSaving(true)
    try {
      await createAddress({ ...draft, isDefault: true })
      setAddresses(await fetchAddresses())
      next()
    } catch (error) {
      setAddressError(error)
    } finally {
      setAddressSaving(false)
    }
  }

  return (
    <div style={{ maxWidth: '34rem' }}>
      <p
        className="hg-kicker mb-1"
        style={{ color: 'var(--hg-fg-muted)', letterSpacing: '0.08em' }}
      >
        Customer dashboard
      </p>
      <h1
        className="mb-2"
        style={{
          fontFamily: 'var(--hg-font-display)',
          fontSize: 'var(--hg-text-2xl)',
          letterSpacing: 'var(--hg-tracking-tight)',
        }}
      >
        Set up your profile
      </h1>
      <p className="mb-3" style={{ color: 'var(--hg-fg-muted)' }}>
        A few details help craftspeople find and reach you. Everything here
        can wait — skip ahead and finish it later from your account.
      </p>

      {/* Step indicator: the shared wizard pattern (ui-spec §2). */}
      <ol
        className="hg-step-indicator list-unstyled d-flex flex-wrap gap-2 mb-3"
        aria-label={`Step ${index + 1} of ${STEPS.length}: ${step.label}`}
      >
        {STEPS.map((item, i) => (
          <li
            key={item.id}
            className={`hg-step ${i === index ? 'hg-step-current' : ''}`}
            aria-current={i === index ? 'step' : undefined}
            style={{ fontSize: '0.85rem' }}
          >
            <span className="hg-step-number">{i + 1}</span>
            <span>{item.label}</span>
          </li>
        ))}
      </ol>

      <Card style={{ background: 'var(--hg-surface)' }} data-testid="wizard-step">
        <Card.Body>
          {step.id === 'photo' && (
            <section aria-labelledby="wizard-photo">
              <h2 id="wizard-photo" className="h5 mb-2">Add a photo</h2>
              <p className="mb-3" style={{ color: 'var(--hg-fg-muted)' }}>
                People trust a face. Yours shows up next to your reviews and
                messages.
              </p>
              <div className="d-flex align-items-center gap-3">
                {user.profileImageUrl ? (
                  <img
                    src={user.profileImageUrl}
                    alt="Your profile photo"
                    className="rounded-circle"
                    width={64}
                    height={64}
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="hg-account-avatar d-inline-flex align-items-center justify-content-center rounded-circle fw-semibold"
                    style={{ width: '4rem', height: '4rem', fontSize: '1.3rem' }}
                  >
                    {(user.firstName?.[0] ?? '?').toUpperCase()}
                  </span>
                )}
                <Button variant="outline-primary" onClick={() => setCropperOpen(true)}>
                  {user.profileImageUrl ? 'Change photo' : 'Choose a photo'}
                </Button>
              </div>
            </section>
          )}

          {step.id === 'name' && (
            <section aria-labelledby="wizard-name">
              <h2 id="wizard-name" className="h5 mb-2">Your name</h2>
              <p className="mb-2" style={{ color: 'var(--hg-fg-muted)' }}>
                How craftspeople should address you.
              </p>
              <form onSubmit={saveNames} noValidate className="row g-2">
                <div className="col-sm-6">
                  <FloatingLabelField
                    id="setup-first-name"
                    label="First name"
                    autoComplete="given-name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    error={(namesError?.fieldErrors ?? []).find((e) => e.field === 'firstName')?.message}
                    required
                  />
                </div>
                <div className="col-sm-6">
                  <FloatingLabelField
                    id="setup-last-name"
                    label="Last name"
                    autoComplete="family-name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    error={(namesError?.fieldErrors ?? []).find((e) => e.field === 'lastName')?.message}
                    required
                  />
                </div>
                {namesError && namesError.status !== 422 && (
                  <div className="col-12">
                    <Alert variant="danger" role="alert">{namesError.message}</Alert>
                  </div>
                )}
                <div className="col-12">
                  <SubmitButton loading={namesSaving}>Continue</SubmitButton>
                </div>
              </form>
            </section>
          )}

          {step.id === 'phone' && (
            <section aria-labelledby="wizard-phone">
              <h2 id="wizard-phone" className="h5 mb-2">Phone number</h2>
              <p className="mb-2" style={{ color: 'var(--hg-fg-muted)' }}>
                Your number is <strong>{user.phone}</strong>
                {user.phoneVerifiedAt ? (
                  ' — already verified.'
                ) : (
                  <>
                    {' — unverified. Changing it sends a code to the new '}
                    {'number; confirming verifies it.'}
                  </>
                )}
              </p>
              {!user.phoneVerifiedAt && (
                <ChangeIdentifierForm channel="phone" onConfirmed={reloadUser} />
              )}
            </section>
          )}

          {step.id === 'address' && (
            <section aria-labelledby="wizard-address">
              <h2 id="wizard-address" className="h5 mb-2">Default address</h2>
              {hasDefaultAddress ? (
                <p className="mb-0" style={{ color: 'var(--hg-fg-muted)' }}>
                  You already have a default address — you can manage the rest
                  in your account.
                </p>
              ) : (
                <>
                  <p className="mb-2" style={{ color: 'var(--hg-fg-muted)' }}>
                    Where craftspeople should find you by default.
                  </p>
                  {addressError && (
                    <Alert variant="danger" role="alert">{addressError.message}</Alert>
                  )}
                  <AddressFields
                    draft={addressDraft}
                    onChange={(patch) => setAddressDraft((current) => ({ ...current, ...patch }))}
                    onSubmit={saveAddress}
                    submitting={addressSaving}
                    submitLabel="Continue"
                  />
                </>
              )}
            </section>
          )}

          {/* Name and phone steps own their Continue (their form submits);
              photo and a satisfied address step get it here. Every step is
              skippable — the customer flow never walls the shell off. */}
          <div className="d-flex flex-wrap gap-2 mt-3">
            {(step.id === 'photo' || (step.id === 'address' && hasDefaultAddress)) && (
              <Button variant="primary" onClick={next} data-testid="wizard-continue">
                {index === STEPS.length - 1 ? 'Finish' : 'Continue'}
              </Button>
            )}
            <Button
              variant="link"
              onClick={() => navigate('/app')}
              data-testid="wizard-skip"
            >
              {complete ? 'Go to your dashboard' : 'Skip for now'}
            </Button>
          </div>
        </Card.Body>
      </Card>

      <PhotoCropper
        open={cropperOpen}
        onClose={() => setCropperOpen(false)}
        onSave={async (blob) => {
          await uploadPhoto(blob)
          await reloadUser()
        }}
      />
    </div>
  )
}
