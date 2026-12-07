/**
 * Owner: Member 7 (Categories) & Member 2 (Design System)
 * Purpose: Initial HandyGrid service categories (from the product blueprint),
 * including illustrative category visuals stored in /public/images/.
 *
 * In production these are configurable by administrators and will be loaded from
 * GET /api/v1/categories. Keep this shape aligned with the `categories` table
 * (id, name, slug, description, display_order).
 */

import { assetUrl } from '../utils/assetUrl.js';

export const categories = [
  {
    id: 1,
    slug: 'photography-videography',
    name: 'Photography and videography',
    shortName: 'Photo & video',
    icon: 'camera',
    image: assetUrl('images/photography-videography.jpg'),
    imageAlt: 'Mirrorless camera on a tripod with studio lighting in a modern creative studio',
    description:
      'Photographers and videographers for weddings, events, portraits, products and promotional content.',
    examples: ['Event coverage', 'Portrait sessions', 'Product photos', 'Highlight videos', 'Drone footage'],
  },
  {
    id: 2,
    slug: 'graphic-design-branding',
    name: 'Graphic design and branding',
    shortName: 'Design & branding',
    icon: 'palette',
    image: assetUrl('images/graphic-design-branding.svg'),
    imageAlt: 'Illustration of a graphic design desk with studio monitor, colour swatches and stylus tablet',
    description:
      'Designers who help businesses and individuals with logos, brand identities, flyers, packaging and social media graphics.',
    examples: ['Logo design', 'Brand identity', 'Flyers and posters', 'Social media graphics', 'Packaging'],
  },
  {
    id: 3,
    slug: 'plumbing-electrical',
    name: 'Plumbing and electrical',
    shortName: 'Plumbing & electrical',
    icon: 'wrench-adjustable',
    image: assetUrl('images/plumbing-electrical.jpg'),
    imageAlt: 'Plumbing and electrical tools arranged on a clean workbench with a royal blue tool bag',
    description:
      'Plumbers and electricians for repairs, installations, maintenance and fault-finding in homes and businesses.',
    examples: ['Leak repairs', 'Pipe installation', 'Wiring and sockets', 'Lighting installation', 'Fault diagnosis'],
  },
  {
    id: 4,
    slug: 'hair-barbering-makeup',
    name: 'Hair, barbering and makeup',
    shortName: 'Hair & makeup',
    icon: 'scissors',
    image: assetUrl('images/hair-barbering-makeup.jpg'),
    imageAlt: 'Modern styling station with clippers, combs, makeup brushes and ring light',
    description:
      'Hairdressers, barbers and makeup artists for everyday styling, special occasions and bridal looks.',
    examples: ['Braiding', 'Haircuts and shaves', 'Bridal makeup', 'Wig installation', 'Home visits'],
  },
  {
    id: 5,
    slug: 'event-planning',
    name: 'Event planning',
    shortName: 'Event planning',
    icon: 'calendar-event',
    image: assetUrl('images/event-planning.svg'),
    imageAlt: 'Illustration of an outdoor celebration arch, string lights and dressed banquet table',
    description:
      'Planners and coordinators for weddings, funerals, birthdays, corporate events and outdoor celebrations.',
    examples: ['Wedding planning', 'Decor and setup', 'Day-of coordination', 'Corporate events', 'Rentals'],
  },
  {
    id: 6,
    slug: 'cleaning-home-maintenance',
    name: 'Cleaning and home maintenance',
    shortName: 'Cleaning & maintenance',
    icon: 'house-check',
    image: assetUrl('images/cleaning-home-maintenance.svg'),
    imageAlt: 'Illustration of a sunlit living room with a royal blue cleaning caddy and folded microfibre towels',
    description:
      'Cleaners and handypersons for regular cleaning, deep cleans, move-in and move-out cleaning and general repairs.',
    examples: ['Home cleaning', 'Deep cleaning', 'Office cleaning', 'Fumigation', 'Minor repairs'],
  },
  {
    id: 7,
    slug: 'catering',
    name: 'Catering',
    shortName: 'Catering',
    icon: 'cup-hot',
    image: assetUrl('images/catering.svg'),
    imageAlt: 'Illustration of a buffet table with stainless chafing dishes and serving platters',
    description:
      'Caterers for parties, office lunches, weddings and private dining, from local favourites to continental menus.',
    examples: ['Party catering', 'Office lunches', 'Small chops', 'Wedding menus', 'Private chef'],
  },
  {
    id: 8,
    slug: 'fashion-design-tailoring',
    name: 'Fashion design and tailoring',
    shortName: 'Fashion & tailoring',
    icon: 'rulers',
    image: assetUrl('images/fashion-design-tailoring.svg'),
    imageAlt: 'Illustration of a tailoring table with Kente-inspired fabric, sewing machine and measuring tape',
    description:
      'Fashion designers, tailors and seamstresses for custom outfits, kente and kaba styles, alterations and uniforms.',
    examples: ['Custom outfits', 'Kaba and slit', 'Alterations', 'Corporate uniforms', 'Bridal wear'],
  },
  {
    id: 9,
    slug: 'car-washing-detailing',
    name: 'Car washing and detailing',
    shortName: 'Car wash & detailing',
    icon: 'car-front',
    image: assetUrl('images/car-washing-detailing.svg'),
    imageAlt: 'Illustration of a modern SUV being detailed with snow foam and water spray',
    description:
      'Car wash and detailing services, including mobile washes at your home or office and interior deep cleans.',
    examples: ['Mobile car wash', 'Interior detailing', 'Engine cleaning', 'Polishing', 'Fleet washing'],
  },
  {
    id: 10,
    slug: 'web-development-it-support',
    name: 'Web development and IT support',
    shortName: 'Web & IT support',
    icon: 'laptop',
    image: assetUrl('images/web-development-it-support.svg'),
    imageAlt: 'Illustration of a web development and IT support workstation with dual displays',
    description:
      'Developers and IT technicians for websites, network setup, computer repairs and ongoing technical support.',
    examples: ['Business websites', 'Network setup', 'Computer repairs', 'Software installation', 'IT support plans'],
  },
];

export function getCategoryBySlug(slug) {
  return categories.find((category) => category.slug === slug) || null;
}
