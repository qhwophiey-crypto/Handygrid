import { useState } from 'react'
import { Alert, Button } from 'react-bootstrap'
import CodeInput from '../forms/CodeInput'
import FloatingLabelField from '../forms/FloatingLabelField'
import SubmitButton from '../forms/SubmitButton'
import { useAttemptCooldown } from '../../features/auth/authLimits'
import { normaliseGhPhone } from '../../features/auth/phone'
import {
  confirmEmailChange,
  confirmPhoneChange,
  requestEmailChange,
  requestPhoneChange,
} from '../../services/accountService'

/**
 * Email/phone change (flow 7: "each via the OTP component"): request the
 * change, then confirm with the SAME 6-digit OTP component the verification
 * screens use — inline, in the authed account area (the /auth/verify route
 * stays GuestOnly for unauthenticated flows). Wrong/expired codes feed back
 * inline; the resend cooldown is 60 s unless the server says otherwise.
 *
 * @param {object} props
 * @param {'email' | 'phone'} props.channel
 * @param {() => Promise<void>} [props.onConfirmed] Called after a successful
 *   confirm (the parent refreshes the identity).
 * @returns {JSX.Element}
 */
const TARGET_ERROR = {
  email: 'Enter a valid email address.',
  phone: 'Enter a Ghana phone number, e.g. +233 24 123 4567.',
}

/** Mask the target for display, like the verification screen does. */
function maskFor(channel, value) {
  if (channel === 'email') {
    const [name, domain] = value.split('@')
    return `${name.slice(0, 2)}${'•'.repeat(Math.max(1, name.length - 2))}@${domain}`
  }
  const digits = value.replace(/\D/g, '')
  return `${digits.slice(0, 4)}${'•'.repeat(Math.max(2, digits.length - 6))}${digits.slice(-2)}`
}

export default function ChangeIdentifierForm({ channel, onConfirmed }) {
  const isEmail = channel === 'email'
  const [target, setTarget] = useState('')
  const [normalised, setNormalised] = useState(null)
  const [code, setCode] = useState('')
  const [step, setStep] = useState('request') // 'request' | 'confirm'
  const [targetError, setTargetError] = useState(null)
  const [formError, setFormError] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [succeeded, setSucceeded] = useState(false)
  const cooldown = useAttemptCooldown()

  function normalise(value) {
    return isEmail ? value.trim().toLowerCase() : normaliseGhPhone(value)
  }

  async function sendCode(rawValue) {
    setFormError(null)
    setTargetError(null)
    const value = normalise(rawValue)
    if (!value || (isEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value))) {
      setTargetError(TARGET_ERROR[channel])
      return false
    }
    setSubmitting(true)
    try {
      if (isEmail) await requestEmailChange(value)
      else await requestPhoneChange(value)
      setNormalised(value)
      setCode('')
      setStep('confirm')
      cooldown.start(60)
      return true
    } catch (error) {
      // A taken/mistyped target is a FIELD error (the mock 422s newEmail /
      // newPhone inline): map it onto the input, not a generic banner.
      const fieldMessage = (error.fieldErrors ?? []).find(
        (item) => item.field === `new${isEmail ? 'Email' : 'Phone'}`,
      )?.message
      if (fieldMessage) {
        setTargetError(fieldMessage)
        return false
      }
      setFormError(error)
      if (error.status === 429) cooldown.start(error.retryAfterSeconds ?? 60)
      return false
    } finally {
      setSubmitting(false)
    }
  }

  async function confirm(codeValue) {
    setFormError(null)
    setSubmitting(true)
    try {
      if (isEmail) await confirmEmailChange(normalised, codeValue)
      else await confirmPhoneChange(normalised, codeValue)
      setSucceeded(true)
      if (onConfirmed) await onConfirmed()
    } catch (error) {
      setFormError(error)
      if (error.status === 429) cooldown.start(error.retryAfterSeconds ?? 60)
      setCode('')
    } finally {
      setSubmitting(false)
    }
  }

  if (succeeded) {
    return (
      <Alert variant="success" data-testid="identifier-changed">
        {isEmail ? 'New email confirmed.' : 'New phone confirmed.'} You are
        all set.
      </Alert>
    )
  }

  if (step === 'request') {
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault()
          sendCode(target)
        }}
        noValidate
      >
        <FloatingLabelField
          id={`new-${channel}`}
          label={isEmail ? 'New email address' : 'New phone number'}
          type={isEmail ? 'email' : 'tel'}
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          error={targetError ?? undefined}
          autoComplete={isEmail ? 'email' : 'tel'}
          inputMode={isEmail ? 'email' : 'tel'}
          required
        />
        {formError && (
          <Alert variant="danger" className="mt-2" role="alert">
            {formError.message}
          </Alert>
        )}
        <SubmitButton loading={submitting} disabled={cooldown.active}>
          {cooldown.active
            ? `Send a new code in ${cooldown.remaining} s`
            : 'Send code'}
        </SubmitButton>
      </form>
    )
  }

  return (
    <div>
      <p className="mb-2" style={{ color: 'var(--hg-fg-muted)' }}>
        We sent a 6-digit code to{' '}
        <strong>{maskFor(channel, normalised)}</strong>.
      </p>
      <CodeInput
        value={code}
        onChange={setCode}
        onComplete={(value) => confirm(value)}
        error={formError?.status === 422 || formError?.status === 410}
        disabled={submitting}
      />
      {formError && (
        <p className="hg-field-error mt-2" role="alert">
          {formError.status === 410
            ? 'That code expired. Send a new one below.'
            : formError.message}
        </p>
      )}
      <div className="d-flex flex-wrap gap-2 mt-3">
        <SubmitButton
          loading={submitting}
          onClick={() => confirm(code)}
          disabled={code.length !== 6 || cooldown.active}
        >
          Confirm
        </SubmitButton>
        <Button
          variant="link"
          onClick={() => setStep('request')}
          disabled={submitting}
        >
          Change the {isEmail ? 'address' : 'number'}
        </Button>
        <Button
          variant="link"
          onClick={() => sendCode(target)}
          disabled={cooldown.active || submitting}
        >
          {cooldown.active
            ? `Resend in ${cooldown.remaining} s`
            : 'Resend code'}
        </Button>
      </div>
    </div>
  )
}
