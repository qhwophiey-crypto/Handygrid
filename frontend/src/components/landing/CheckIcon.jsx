// Minimal check glyph for the landing page (the shared icon set has no
// plain check; it only ships the badged/calendar variants).
export default function Check({ size = 16, ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <path d="M5 12.5 10 17.5 19 7" />
    </svg>
  )
}
