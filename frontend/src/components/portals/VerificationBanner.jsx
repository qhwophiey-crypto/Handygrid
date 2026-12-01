import { Alert } from 'react-bootstrap'
import { Link } from 'react-router'

/**
 * Verification-status banner (route map: the provider shell "shows the
 * verification-status banner"; the hand-off to /provider/verification is
 * clean — NO document upload here, that is the verification slice's call).
 * Shown for every status except APPROVED; each status gets copy that names
 * the state and the next action (ui-spec copy rules).
 *
 * @param {object} props
 * @param {string} props.status `providerVerificationStatus` from /users/me.
 * @returns {JSX.Element | null} Null when approved (nothing to say).
 */
const COPY = {
  PENDING: {
    body: 'Your provider profile is waiting for review. Customers cannot book you until it is approved.',
    action: 'See what is needed',
  },
  SUBMITTED: {
    body: 'Your documents are in review. This usually takes a day or two.',
    action: 'Check the status',
  },
  REJECTED: {
    body: 'Your last verification submission was not approved. Review the notes and resubmit.',
    action: 'Review and resubmit',
  },
}

export default function VerificationBanner({ status }) {
  const copy = COPY[status]
  if (!copy) return null
  return (
    <Alert variant="warning" className="hg-verification-banner mb-4">
      <span className="fw-semibold">Verification pending.</span> {copy.body}{' '}
      <Alert.Link as={Link} to="/provider/verification">
        {copy.action}
      </Alert.Link>
    </Alert>
  )
}
