/**
 * Owner: Member 2 (Design System) & Member 1 (Integration)
 * Purpose: Central site configuration — brand, logo, navigation and contact placeholders.
 *
 * Replace the placeholder values below when official details are confirmed.
 * Anything left as `null` is rendered as a clearly labelled placeholder in the UI.
 */

export const siteConfig = {
  name: 'HandyGrid',
  tagline: 'Find trusted local services, all in one place.',
  shortDescription:
    'HandyGrid is a Ghana-first marketplace that helps customers discover and connect with local service providers.',

  /**
   * Logo slot.
   * To use the official logo:
   *   1. Add the file, e.g. `src/assets/logo.svg` (and optionally `logo-light.svg` for dark backgrounds).
   *   2. Import it here:  import logoUrl from '../assets/logo.svg';
   *   3. Set `src: logoUrl` (and `srcOnDark` if you have a light version).
   * While `src` is null, the text "HandyGrid" is shown instead.
   */
  logo: {
    src: null,
    srcOnDark: null,
    alt: 'HandyGrid',
    height: 32,
  },

  /** Contact details — placeholders until official details are provided. */
  contact: {
    email: null,
    phone: null,
    address: null,
    hours: null,
  },

  /** Optional social profiles. Leave `url` as null to show a "coming soon" placeholder. */
  social: [
    { id: 'facebook', label: 'Facebook', icon: 'facebook', url: null },
    { id: 'instagram', label: 'Instagram', icon: 'instagram', url: null },
    { id: 'x', label: 'X (Twitter)', icon: 'twitter-x', url: null },
    { id: 'linkedin', label: 'LinkedIn', icon: 'linkedin', url: null },
  ],
};

export const primaryNav = [
  { label: 'Home', to: '/', end: true },
  { label: 'Browse Services', to: '/services' },
  { label: 'How It Works', to: '/how-it-works' },
  { label: 'For Providers', to: '/for-providers' },
  { label: 'About', to: '/about' },
];

export const footerNav = [
  {
    heading: 'Explore',
    links: [
      { label: 'Browse services', to: '/services' },
      { label: 'How it works', to: '/how-it-works' },
      { label: 'Plumbing and electrical', to: '/services/plumbing-electrical' },
      { label: 'Cleaning and home maintenance', to: '/services/cleaning-home-maintenance' },
    ],
  },
  {
    heading: 'For providers',
    links: [
      { label: 'Why join HandyGrid', to: '/for-providers' },
      { label: 'Create a provider account', to: '/create-account?intent=provider' },
      { label: 'Approval process', to: '/for-providers#approval' },
    ],
  },
  {
    heading: 'Company',
    links: [
      { label: 'About HandyGrid', to: '/about' },
      { label: 'Contact', to: '/contact' },
      { label: 'Sign in', to: '/sign-in' },
      { label: 'Create account', to: '/create-account' },
    ],
  },
];
