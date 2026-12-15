// The HANDY GRID mark: a modular grid of craftspeople. Authored inline SVG
// (no icon-library dependency for the foundation); stroke weight matches the
// eye glyphs used by PasswordField. Decorative: aria-hidden by default.
export default function BrandMark({ size = 28 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="32" height="32" rx="7" fill="var(--hg-primary)" />
      <path
        d="M8 12.5 16 7l8 5.5-8 5.5-8-5.5Z"
        fill="var(--hg-primary-tint)"
        stroke="var(--hg-primary-tint)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M8 19.5 16 14l8 5.5L16 25l-8-5.5Z"
        fill="var(--hg-primary-fg)"
        fillOpacity="0.9"
        stroke="var(--hg-primary-fg)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  )
}
