import { useEffect, useState } from 'react'
import { Alert, Form } from 'react-bootstrap'
import { fetchCities, fetchRegions } from '../../services/accountService'
import FloatingLabelField from '../../components/forms/FloatingLabelField'
import SubmitButton from '../../components/forms/SubmitButton'
import { validateAddressDraft } from '../../features/account/addressForm'
import { normaliseGhPhone } from '../../features/auth/phone'

/**
 * Address form fields shared by the addresses surface and the profile-setup
 * wizard (flow 7: the default address is one wizard step, the same form).
 * Region + city selects are fed by the API (A-8) — never hard-coded; the
 * city list reloads on region change and the draft resets its city then.
 *
 * @param {object} props
 * @param {import('../../features/account/addressForm').AddressDraft} props.draft
 * @param {(patch: Partial<import('../../features/account/addressForm').AddressDraft>) => void} props.onChange
 * @param {string} [props.submitLabel='Save address']
 * @param {(draft: import('../../features/account/addressForm').AddressDraft) => void} props.onSubmit
 * @param {boolean} [props.submitting]
 * @returns {JSX.Element}
 */
export default function AddressFields({
  draft,
  onChange,
  onSubmit,
  submitLabel = 'Save address',
  submitting = false,
}) {
  const [regions, setRegions] = useState([])
  const [cities, setCities] = useState([])
  const [errors, setErrors] = useState({})
  const [loadError, setLoadError] = useState(null)

  useEffect(() => {
    let alive = true
    // Region names change rarely; cities load per selected region below.
    fetchRegions()
      .then((list) => alive && setRegions(list))
      .catch(() => {
        if (alive)
          setLoadError('We could not load the region list. Check your connection and reload.')
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!draft.region) {
      setCities([])
      return undefined
    }
    let alive = true
    const region = regions.find((r) => r.name === draft.region)
    if (!region) {
      setCities([])
      return undefined
    }
    fetchCities(region.id)
      .then((list) => alive && setCities(list))
      .catch(() => alive && setCities([]))
    return () => {
      alive = false
    }
  }, [draft.region, regions])

  function submit(event) {
    event.preventDefault()
    const found = validateAddressDraft(draft, regions, cities)
    setErrors(found)
    if (Object.keys(found).length === 0) {
      // The server speaks E.164: a local format travels normalised.
      onSubmit({ ...draft, phone: normaliseGhPhone(draft.phone) ?? draft.phone })
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      {loadError && <Alert variant="warning" role="alert">{loadError}</Alert>}
      <div className="row g-2">
        <div className="col-sm-6">
          <FloatingLabelField
            id="address-label"
            label="Name this address"
            value={draft.label}
            onChange={(e) => onChange({ label: e.target.value })}
            error={errors.label}
            placeholder="Home, Work…"
          />
        </div>
        <div className="col-sm-6">
          <FloatingLabelField
            id="address-recipient"
            label="Who to ask for"
            autoComplete="name"
            value={draft.recipientName}
            onChange={(e) => onChange({ recipientName: e.target.value })}
            error={errors.recipientName}
          />
        </div>
        <div className="col-sm-6">
          <FloatingLabelField
            id="address-phone"
            label="Phone for updates"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={draft.phone}
            onChange={(e) => onChange({ phone: e.target.value })}
            error={errors.phone}
          />
        </div>
        <div className="col-sm-6">
          <FloatingLabelField
            id="address-postal"
            label="Postal code (optional)"
            value={draft.postalCode}
            onChange={(e) => onChange({ postalCode: e.target.value })}
            error={errors.postalCode}
          />
        </div>
        <div className="col-12">
          <FloatingLabelField
            id="address-line1"
            label="Street and number"
            value={draft.addressLine1}
            onChange={(e) => onChange({ addressLine1: e.target.value })}
            error={errors.addressLine1}
          />
        </div>
        <div className="col-12">
          <FloatingLabelField
            id="address-line2"
            label="Apartment, floor (optional)"
            value={draft.addressLine2}
            onChange={(e) => onChange({ addressLine2: e.target.value })}
            error={errors.addressLine2}
          />
        </div>
        <div className="col-sm-6">
          <FloatingLabelField
            id="address-area"
            label="Area (optional)"
            value={draft.area}
            onChange={(e) => onChange({ area: e.target.value })}
            error={errors.area}
          />
        </div>
        <div className="col-sm-6">
          <Form.Group>
            <Form.Select
              id="address-region"
              value={draft.region}
              onChange={(e) => onChange({ region: e.target.value, city: '' })}
              isInvalid={Boolean(errors.region)}
              aria-label="Region"
              required
            >
              <option value="">Select region…</option>
              {regions.map((region) => (
                <option key={region.id} value={region.name}>
                  {region.name}
                </option>
              ))}
            </Form.Select>
            {errors.region && (
              <p className="hg-field-error" role="alert">{errors.region}</p>
            )}
          </Form.Group>
        </div>
        <div className="col-sm-6">
          <Form.Group>
            <Form.Select
              id="address-city"
              value={draft.city}
              onChange={(e) => onChange({ city: e.target.value })}
              isInvalid={Boolean(errors.city)}
              aria-label="City or town"
              disabled={!draft.region}
              required
            >
              <option value="">
                {draft.region ? 'Select city or town…' : 'Pick a region first'}
              </option>
              {cities.map((city) => (
                <option key={city.id} value={city.name}>
                  {city.name}
                </option>
              ))}
            </Form.Select>
            {errors.city && (
              <p className="hg-field-error" role="alert">{errors.city}</p>
            )}
          </Form.Group>
        </div>
        <div className="col-sm-6 d-flex align-items-center">
          <Form.Check
            id="address-default"
            type="switch"
            label="Make this my default address"
            checked={draft.isDefault}
            onChange={(e) => onChange({ isDefault: e.target.checked })}
          />
        </div>
      </div>
      <div className="mt-3">
        <SubmitButton loading={submitting}>{submitLabel}</SubmitButton>
      </div>
    </form>
  )
}
