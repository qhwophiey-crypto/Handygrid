/**
 * Owner: Member 7 (Search) & Member 3 (Customer UI)
 * Purpose: Pure filtering/sorting helpers for service listings.
 * The future search API (GET /api/v1/search/services) should accept the same parameters.
 */
import { priceSortValue } from './format.js';
import { getCategoryBySlug } from '../data/categories.js';

export const sortOptions = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'rating', label: 'Highest rated' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
];

export const providerTypeOptions = [
  { value: '', label: 'Any provider type' },
  { value: 'INDIVIDUAL', label: 'Individual / freelancer' },
  { value: 'BUSINESS', label: 'Business' },
];

export const pricingTypeOptions = [
  { value: '', label: 'Any pricing style' },
  { value: 'FIXED', label: 'Fixed price' },
  { value: 'STARTING_FROM', label: 'Starting from' },
  { value: 'HOURLY', label: 'Hourly rate' },
  { value: 'PRICE_RANGE', label: 'Price range' },
  { value: 'QUOTE_REQUIRED', label: 'Quote required' },
];

export const bookingTypeOptions = [
  { value: '', label: 'Any booking type' },
  { value: 'INSTANT', label: 'Instant booking' },
  { value: 'REQUEST', label: 'Booking request' },
];

/** Keys read from / written to the URL query string. */
export const FILTER_KEYS = ['q', 'location', 'category', 'type', 'pricing', 'booking', 'sort'];

export function readFilters(searchParams) {
  return {
    q: searchParams.get('q') || '',
    location: searchParams.get('location') || '',
    category: searchParams.get('category') || '',
    type: searchParams.get('type') || '',
    pricing: searchParams.get('pricing') || '',
    booking: searchParams.get('booking') || '',
    sort: searchParams.get('sort') || 'recommended',
  };
}

function normalise(value) {
  return value.toLowerCase().normalize('NFKD').replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Common everyday words mapped to terms used in listings. */
const SYNONYMS = {
  electrician: 'electrical',
  electricians: 'electrical',
  hairdresser: 'hair',
  hairdressers: 'hair',
  seamstress: 'tailoring',
  cleaner: 'cleaning',
  photographer: 'photo',
  videographer: 'video',
  website: 'web',
  websites: 'web',
  computer: 'computer',
  wedding: 'wedding',
  food: 'catering',
};

function matchesQuery(listing, query) {
  if (!query) return true;
  const category = getCategoryBySlug(listing.categorySlug);
  const haystack = normalise(
    [
      listing.title,
      listing.summary,
      listing.providerName,
      category?.name,
      category?.shortName,
      ...(category?.examples || []),
    ].join(' ')
  );
  // Every word in the query must appear somewhere (simple AND search).
  // Handles simple plurals/role words, e.g. "plumber" -> "plumb", "cleaners" -> "clean".
  return normalise(query)
    .split(' ')
    .filter(Boolean)
    .every((word) => {
      const term = SYNONYMS[word] || word;
      const stem = term.replace(/(ers|er|ing|s)$/, '');
      return haystack.includes(term) || (stem.length >= 3 && haystack.includes(stem));
    });
}

function matchesLocation(listing, location) {
  if (!location) return true;
  const needle = normalise(location);
  return normalise(`${listing.location} ${listing.area}`).includes(needle);
}

export function filterListings(listings, filters) {
  return listings.filter(
    (listing) =>
      (!filters.category || listing.categorySlug === filters.category) &&
      (!filters.type || listing.providerType === filters.type) &&
      (!filters.pricing || listing.pricing.type === filters.pricing) &&
      (!filters.booking || listing.bookingType === filters.booking) &&
      matchesLocation(listing, filters.location) &&
      matchesQuery(listing, filters.q)
  );
}

export function sortListings(listings, sort) {
  const sorted = [...listings];
  switch (sort) {
    case 'rating':
      return sorted.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
    case 'price-asc':
      return sorted.sort((a, b) => priceSortValue(a.pricing) - priceSortValue(b.pricing));
    case 'price-desc':
      return sorted.sort((a, b) => {
        const av = priceSortValue(a.pricing);
        const bv = priceSortValue(b.pricing);
        // Keep quote-only listings at the end in both directions.
        if (av === Infinity && bv === Infinity) return 0;
        if (av === Infinity) return 1;
        if (bv === Infinity) return -1;
        return bv - av;
      });
    case 'recommended':
    default:
      return sorted.sort((a, b) => a.rank - b.rank);
  }
}
