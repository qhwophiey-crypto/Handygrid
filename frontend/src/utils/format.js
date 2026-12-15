/**
 * Owner: Member 2 (Design System) & Member 7 (Services)
 * Purpose: Display formatting helpers for prices, pricing types and provider/booking types.
 */

const currency = new Intl.NumberFormat('en-GH', { maximumFractionDigits: 0 });

export function formatCedis(amount) {
  return `GH₵ ${currency.format(amount)}`;
}

export const pricingTypeLabels = {
  FIXED: 'Fixed price',
  STARTING_FROM: 'Starting from',
  HOURLY: 'Hourly rate',
  PRICE_RANGE: 'Price range',
  QUOTE_REQUIRED: 'Quote required',
};

export const pricingTypeHelp = {
  FIXED: 'One agreed price for the service described.',
  STARTING_FROM: 'The lowest price for this service. The final price depends on your requirements.',
  HOURLY: 'Charged per hour of work. Agree on the estimated hours before work begins.',
  PRICE_RANGE: 'The expected price falls within this range, depending on scope.',
  QUOTE_REQUIRED: 'The provider will give a price after understanding what you need.',
};

export function formatPrice(pricing) {
  if (!pricing) return '';
  const unit = pricing.unit ? ` / ${pricing.unit}` : '';
  switch (pricing.type) {
    case 'FIXED':
      return `${formatCedis(pricing.amount)}${unit}`;
    case 'STARTING_FROM':
      return `From ${formatCedis(pricing.amount)}${unit}`;
    case 'HOURLY':
      return `${formatCedis(pricing.amount)} / ${pricing.unit || 'hour'}`;
    case 'PRICE_RANGE':
      return `${formatCedis(pricing.min)} to ${formatCedis(pricing.max)}`;
    case 'QUOTE_REQUIRED':
    default:
      return 'Quote on request';
  }
}

/** Numeric value used for price sorting. Quote-only listings sort last. */
export function priceSortValue(pricing) {
  if (!pricing) return Number.POSITIVE_INFINITY;
  if (pricing.type === 'PRICE_RANGE') return pricing.min;
  if (pricing.type === 'QUOTE_REQUIRED') return Number.POSITIVE_INFINITY;
  return pricing.amount;
}

export const providerTypeLabels = {
  INDIVIDUAL: 'Individual',
  BUSINESS: 'Business',
};

export const bookingTypeLabels = {
  INSTANT: 'Instant booking',
  REQUEST: 'Booking request',
};

export const bookingTypeHelp = {
  INSTANT: 'Eligible time slots can be booked directly, without waiting for the provider to accept.',
  REQUEST: 'You send your preferred time and requirements. The booking is confirmed only after the provider accepts.',
};
