/**
 * Address form state + client-side validation (PR #8). Mirrors the server's
 * A-9 rules (the server stays authoritative — these are the inline hints
 * that stop a doomed submit). Regions/cities come from the API (A-8) and are
 * passed in, never hard-coded (flow 7).
 *
 * @typedef {object} AddressDraft
 * @property {string} label
 * @property {string} recipientName
 * @property {string} phone
 * @property {string} addressLine1
 * @property {string} addressLine2
 * @property {string} area
 * @property {string} city
 * @property {string} region
 * @property {string} postalCode
 * @property {boolean} isDefault
 */

/** @returns {AddressDraft} A blank draft (or one seeded from an address). */
export function blankAddress(address = {}) {
  return {
    label: address.label ?? '',
    recipientName: address.recipientName ?? '',
    phone: address.phone ?? '',
    addressLine1: address.addressLine1 ?? '',
    addressLine2: address.addressLine2 ?? '',
    area: address.area ?? '',
    city: address.city ?? '',
    region: address.region ?? '',
    postalCode: address.postalCode ?? '',
    isDefault: address.isDefault ?? false,
  }
}

// The phone normalisation every auth form shares (libphonenumber-js, GH
// metadata): a local format like `020 876 5432` validates and travels as
// E.164 — the server stores what it is sent.
import { normaliseGhPhone } from '../auth/phone'

/**
 * The client mirrors the server's field rules; anything the server adds
 * later still lands in the form's error summary (ui-spec §3).
 *
 * @param {AddressDraft} draft
 * @param {{ id: string, name: string }[]} regions From GET /regions.
 * @param {{ id: string, name: string }[]} cities Regions' cities.
 * @returns {Partial<Record<keyof AddressDraft, string>>} Field → message.
 */
export function validateAddressDraft(draft, regions, cities) {
  const errors = {}
  const set = (field, message) => {
    if (!errors[field]) errors[field] = message
  }
  if (!draft.label.trim()) set('label', 'Give this address a name.')
  if (draft.label.trim().length > 60) set('label', 'Up to 60 characters.')
  if (!draft.recipientName.trim()) set('recipientName', 'Who should we ask for at the door?')
  if (!draft.phone.trim()) set('phone', 'A phone number for delivery updates.')
  else if (!normaliseGhPhone(draft.phone))
    set('phone', 'Ghana number, e.g. +233 24 123 4567.')
  if (draft.addressLine1.trim().length < 4) set('addressLine1', 'The street and number.')
  if (!draft.region) set('region', 'Pick your region.')
  else if (!regions.some((r) => r.name === draft.region)) set('region', 'Pick your region from the list.')
  if (!draft.city) set('city', 'Pick your city or town.')
  else if (!cities.some((c) => c.name === draft.city)) set('city', 'Pick your city or town from the list.')
  return errors
}
