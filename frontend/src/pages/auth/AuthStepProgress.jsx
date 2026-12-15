/**
 * Chunky progress segments for the stepped sign-up wizard (AskMeQuestions
 * pattern from the v5 preview): one segment per step, filled up to and
 * including the current step, plus the plain "Step n of N" label. The bars
 * are decorative (the label carries the position), so they are aria-hidden.
 *
 * @param {object} props
 * @param {number} props.currentStep 1-based current step.
 * @param {number} props.totalSteps
 */
export default function AuthStepProgress({ currentStep, totalSteps }) {
  return (
    <div data-testid="auth-step-progress" className="mb-4">
      <div
        aria-hidden="true"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${totalSteps}, minmax(0, 1fr))`,
          gap: 'var(--hg-space-2)',
          marginBottom: 'var(--hg-space-2)',
        }}
      >
        {Array.from({ length: totalSteps }, (_, index) => (
          <span
            key={index}
            style={{
              display: 'block',
              height: '12px',
              borderRadius: 'var(--hg-radius-full)',
              background: 'var(--hg-primary-tint)',
              overflow: 'hidden',
            }}
          >
            <span
              style={{
                display: 'block',
                height: '100%',
                width: index < currentStep ? '100%' : '0%',
                background: 'var(--hg-primary)',
                borderRadius: 'var(--hg-radius-full)',
                transition: 'width var(--hg-motion-slow) var(--hg-ease-out)',
              }}
            />
          </span>
        ))}
      </div>
      <p
        className="small mb-0"
        style={{ color: 'var(--hg-fg-muted)', fontWeight: 700 }}
      >
        Step {currentStep} of {totalSteps}
      </p>
    </div>
  )
}
