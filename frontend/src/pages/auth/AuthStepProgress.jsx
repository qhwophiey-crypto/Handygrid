import { Fragment } from 'react'
import Check from '../../components/landing/CheckIcon.jsx'

/**
 * Progress for the stepped sign-up wizard (provider sign-up: Account, Your
 * craft), drawn as numbered dots joined by a line that fills as steps are
 * completed. Finished steps show a tick and the current step is ringed.
 * The dots are decorative; the plain "Step n of N" label carries the
 * position for assistive technology.
 *
 * @param {object} props
 * @param {number} props.currentStep 1-based current step.
 * @param {number} props.totalSteps
 */
export default function AuthStepProgress({ currentStep, totalSteps }) {
  return (
    <div data-testid="auth-step-progress" className="mb-4">
      <div className="au-steps" aria-hidden="true">
        {Array.from({ length: totalSteps }, (_, index) => {
          const step = index + 1
          const state = step < currentStep ? 'is-done' : step === currentStep ? 'is-current' : ''
          return (
            <Fragment key={step}>
              <span className={`au-steps__dot ${state}`}>
                <span>{step}</span>
                <Check size={14} />
              </span>
              {step < totalSteps && (
                <span className="au-steps__bar">
                  <b className={step < currentStep ? 'is-done' : undefined} />
                </span>
              )}
            </Fragment>
          )
        })}
      </div>
      <p className="small mb-0" style={{ color: 'var(--hg-fg-muted)', fontWeight: 700 }}>
        Step {currentStep} of {totalSteps}
      </p>
    </div>
  )
}

