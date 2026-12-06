/**
 * Owner: Member 7 (Location) & Member 2 (Design System)
 * Purpose: Example Ghanaian locations used for search suggestions and filters.
 * In production these come from the structured `locations` table.
 */

export const locations = [
  { city: 'Accra', region: 'Greater Accra' },
  { city: 'Tema', region: 'Greater Accra' },
  { city: 'Kumasi', region: 'Ashanti' },
  { city: 'Takoradi', region: 'Western' },
  { city: 'Cape Coast', region: 'Central' },
  { city: 'Tamale', region: 'Northern' },
  { city: 'Ho', region: 'Volta' },
  { city: 'Koforidua', region: 'Eastern' },
  { city: 'Sunyani', region: 'Bono' },
];

export const locationNames = locations.map((location) => location.city);
