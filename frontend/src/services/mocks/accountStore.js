// Account-slice mock data + mutable stores (PR #8). Split out of
// handlers.js so the data layer has no handler imports (no cycle):
// handlers.js owns the endpoints, this file owns the state they mutate.
//
// Mock-session notes (dev/test only, never a production bundle):
// - `overrides` persists MUTATED account fields across reloads via
//   localStorage (`hg_mock_account_overrides`), full user objects keyed by
//   the CURRENT email — email change re-keys the entry so login and
//   /users/me resolve the new identity. Resolution order everywhere:
//   overrides ?? MOCK_USERS ?? registeredUsers (handlers.js).
// - addresses / notification preferences persist per account
//   (`hg_mock_account_data`).
// - sessions are IN-MEMORY (per worker): they are ephemeral by nature and
//   reset on reload, which is exactly how the real list feels on a fresh
//   boot. The current session is marked (contract-issue #10: the schema has
//   no marker — A-10 ASSUMES the API adds one; flagged in api-needs).

/** @returns {string | null} The signed-in mock identity's email key. */
export function currentAccountKey() {
  try {
    return (
      window.localStorage.getItem('hg_mock_user') ?? 'demo@handygrid.test'
    )
  } catch {
    return 'demo@handygrid.test'
  }
}

/** Field overrides so mutations survive a reload (see header). */
const OVERRIDES_KEY = 'hg_mock_account_overrides'

function loadOverrides() {
  try {
    const raw = window.localStorage.getItem(OVERRIDES_KEY)
    return raw ? new Map(Object.entries(JSON.parse(raw))) : new Map()
  } catch {
    return new Map()
  }
}

/** @type {Map<string, object>} full user objects by current email key. */
export const accountOverrides = loadOverrides()

export function persistOverrides() {
  try {
    window.localStorage.setItem(
      OVERRIDES_KEY,
      JSON.stringify(Object.fromEntries(accountOverrides)),
    )
  } catch {
    /* storage unavailable: in-memory only (jsdom tests still pass) */
  }
}

/**
 * The effective user for a key: a mutated account wins over the seed.
 * @param {string} key lower-cased email
 * @param {Record<string, object>} seeds MOCK_USERS (passed in; no import cycle)
 */
export function overrideUser(key, seeds) {
  return accountOverrides.get(key) ?? seeds[key]
}

/** Persist a full mutated user; re-keys on email change (old key dropped). */
export function saveUserOverride(key, user, previousKey = key) {
  accountOverrides.set(key, user)
  if (previousKey !== key) accountOverrides.delete(previousKey)
  persistOverrides()
}

// ─── Addresses + notification preferences (per account) ───────────────────

const DATA_KEY = 'hg_mock_account_data'

/**
 * @typedef {object} MockAccountData
 * @property {object[]} [addresses]
 * @property {object} [notificationPreferences]
 */

/** @type {Map<string, MockAccountData>} */
const accountData = loadAccountData()

function loadAccountData() {
  try {
    const raw = window.localStorage.getItem(DATA_KEY)
    return raw ? new Map(Object.entries(JSON.parse(raw))) : new Map()
  } catch {
    return new Map()
  }
}

function persistAccountData() {
  try {
    window.localStorage.setItem(
      DATA_KEY,
      JSON.stringify(Object.fromEntries(accountData)),
    )
  } catch {
    /* in-memory only */
  }
}

/** Seeded addresses (A-9 shape): demo@ has one, everyone else starts empty —
 *  the account area's empty state is a real journey, not a contrived one. */
const SEED_ADDRESSES = {
  'demo@handygrid.test': [
    {
      id: 'addr_mock_1',
      label: 'Home',
      recipientName: 'Kofi Mensah',
      phone: '+233241234567',
      addressLine1: '12 Palm Street',
      addressLine2: '',
      area: 'Osu',
      city: 'Accra',
      region: 'Greater Accra',
      countryCode: 'GH',
      postalCode: '',
      isDefault: true,
    },
  ],
}

export function accountAddresses(key) {
  return accountData.get(key)?.addresses ?? SEED_ADDRESSES[key] ?? []
}

/**
 * Validate + normalise an address write (A-9). Names, not ids — the schema
 * stores names (contract-issue #14's open question; the mock picks names
 * and the client submits what the selects return).
 * @returns {{ ok: true, value: object } | { ok: false, errors: {field: string, message: string}[] }}
 */
export function validateAddress(body, existing = {}) {
  const errors = []
  const value = {
    label: String(body?.label ?? existing.label ?? '').trim(),
    recipientName: String(body?.recipientName ?? existing.recipientName ?? '').trim(),
    phone: String(body?.phone ?? existing.phone ?? '').trim(),
    addressLine1: String(body?.addressLine1 ?? existing.addressLine1 ?? '').trim(),
    addressLine2: String(body?.addressLine2 ?? existing.addressLine2 ?? '').trim(),
    area: String(body?.area ?? existing.area ?? '').trim(),
    city: String(body?.city ?? existing.city ?? '').trim(),
    region: String(body?.region ?? existing.region ?? '').trim(),
    countryCode: 'GH',
    postalCode: String(body?.postalCode ?? existing.postalCode ?? '').trim(),
    isDefault: Boolean(body?.isDefault ?? existing.isDefault ?? false),
  }
  if (value.label.length < 1 || value.label.length > 60)
    errors.push({ field: 'label', message: 'Give this address a name (up to 60 characters).' })
  if (value.recipientName.length < 1 || value.recipientName.length > 120)
    errors.push({ field: 'recipientName', message: 'Who should we ask for at the door?' })
  if (!/^\+233\d{9}$/.test(value.phone))
    errors.push({ field: 'phone', message: 'Enter a Ghana phone number, e.g. +233 24 123 4567.' })
  if (value.addressLine1.length < 4 || value.addressLine1.length > 200)
    errors.push({ field: 'addressLine1', message: 'The street and number (4 to 200 characters).' })
  if (!value.city) errors.push({ field: 'city', message: 'Pick your city or town.' })
  if (!value.region) errors.push({ field: 'region', message: 'Pick your region.' })
  if (!REGIONS.some((r) => r.name === value.region))
    errors.push({ field: 'region', message: 'Pick your region from the list.' })
  else if (!citiesFor(value.region).some((c) => c.name === value.city))
    errors.push({ field: 'city', message: 'Pick your city or town from the list.' })
  if (errors.length) return { ok: false, errors }
  return { ok: true, value }
}

/** Address CRUD against the persistent store; returns the written list. */
export function writeAddresses(key, mutate) {
  const next = mutate(accountAddresses(key).map((a) => ({ ...a })))
  accountData.set(key, { ...(accountData.get(key) ?? {}), addresses: next })
  persistAccountData()
  return next
}

/** Setting a default clears the others (one default, server-authoritative). */
export function applyDefault(list, id) {
  const found = list.some((a) => a.id === id)
  if (!found) return list
  return list.map((a) => ({ ...a, isDefault: a.id === id }))
}

// ─── Notification preferences (shape ASSUMED — A-14, PR #8) ────────────────

const DEFAULT_PREFERENCES = Object.freeze({
  emailBookingUpdates: true,
  smsBookingUpdates: false,
  emailMarketing: false,
  smsMarketing: false,
})

export function accountPreferences(key) {
  return {
    ...DEFAULT_PREFERENCES,
    ...(accountData.get(key)?.notificationPreferences ?? {}),
  }
}

export function writePreferences(key, patch) {
  const current = accountPreferences(key)
  const next = { ...current }
  for (const flag of Object.keys(DEFAULT_PREFERENCES)) {
    if (flag in (patch ?? {})) next[flag] = Boolean(patch[flag])
  }
  accountData.set(key, { ...(accountData.get(key) ?? {}), notificationPreferences: next })
  persistAccountData()
  return next
}

// ─── Sessions (in-memory per worker; A-10/A-11) ────────────────────────────

/** The current session gets a stable id; the past devices are seeded. */
const CURRENT_SESSION = Object.freeze({
  id: 'sess_current',
  deviceLabel: 'This device',
  userAgent: 'mock-current-session',
  current: true,
  createdAt: '2026-11-28T09:00:00Z',
  expiresAt: '2026-12-28T09:00:00Z',
})

const SEED_SESSIONS = () => [
  CURRENT_SESSION,
  {
    id: 'sess_mock_phone',
    deviceLabel: 'Samsung Galaxy A15 · Chrome',
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Galaxy A15) Chrome/131',
    current: false,
    createdAt: '2026-11-20T18:30:00Z',
    expiresAt: '2026-12-20T18:30:00Z',
  },
  {
    id: 'sess_mock_laptop',
    deviceLabel: 'Windows 11 · Edge',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/130',
    current: false,
    createdAt: '2026-11-25T11:15:00Z',
    expiresAt: '2026-12-25T11:15:00Z',
  },
]

/** @type {Map<string, object[]>} key -> live session list (memory only). */
const liveSessions = new Map()

export function accountSessions(key) {
  if (!liveSessions.has(key)) liveSessions.set(key, SEED_SESSIONS())
  return liveSessions.get(key)
}

export function mutateSessions(key, mutate) {
  const next = mutate(accountSessions(key).map((s) => ({ ...s })))
  liveSessions.set(key, next)
  return next
}

// ─── Ghana regions + cities (the API's data, never the client's) ───────────

/** A-8: `GET /regions`. Real GH administrative regions (16). */
export const REGIONS = Object.freeze([
  { id: 'gh-ahafo', name: 'Ahafo' },
  { id: 'gh-ashanti', name: 'Ashanti' },
  { id: 'gh-bono', name: 'Bono' },
  { id: 'gh-bono-east', name: 'Bono East' },
  { id: 'gh-central', name: 'Central' },
  { id: 'gh-eastern', name: 'Eastern' },
  { id: 'gh-greater-accra', name: 'Greater Accra' },
  { id: 'gh-north-east', name: 'North East' },
  { id: 'gh-northern', name: 'Northern' },
  { id: 'gh-oti', name: 'Oti' },
  { id: 'gh-savannah', name: 'Savannah' },
  { id: 'gh-upper-east', name: 'Upper East' },
  { id: 'gh-upper-west', name: 'Upper West' },
  { id: 'gh-volta', name: 'Volta' },
  { id: 'gh-western', name: 'Western' },
  { id: 'gh-western-north', name: 'Western North' },
])

const CITIES = Object.freeze({
  Ahafo: ['Goaso', 'Bechem'],
  Ashanti: ['Kumasi', 'Obuasi', 'Ejisu'],
  Bono: ['Sunyani', 'Berekum'],
  'Bono East': ['Techiman', 'Kintampo'],
  Central: ['Cape Coast', 'Winneba', 'Elmina'],
  Eastern: ['Koforidua', 'Nkawkaw', 'Nsawam'],
  'Greater Accra': ['Accra', 'Tema', 'Madina'],
  'North East': ['Nalerigu', 'Walewale'],
  Northern: ['Tamale', 'Yendi'],
  Oti: ['Dambai', 'Nkwanta'],
  Savannah: ['Damongo', 'Salaga'],
  'Upper East': ['Bolgatanga', 'Bawku'],
  'Upper West': ['Wa', 'Tumu'],
  Volta: ['Ho', 'Keta', 'Hohoe'],
  Western: ['Takoradi', 'Tarkwa'],
  'Western North': ['Sefwi Wiawso', 'Bibiani'],
})

/** A-8: `GET /regions/{id}/cities`. */
export function citiesForRegionId(regionId) {
  const region = REGIONS.find((r) => r.id === regionId)
  return region ? citiesFor(region.name) : []
}

/** Cities for a region NAME (the form submits names — contract-issue #14). */
export function citiesFor(regionName) {
  return (CITIES[regionName] ?? []).map((name, i) => ({
    id: `${REGIONS.find((r) => r.name === regionName)?.id ?? 'gh'}-${i + 1}`,
    name,
  }))
}

// ─── Photo upload (A-15, ASSUMED) ─────────────────────────────────────────

/**
 * The mock cannot store real files: it validates like the server would and
 * hands back a stable CDN-shaped URL (mock-only, documented in api-needs).
 * The avatar renders from `profileImageUrl` exactly as the real one will.
 */
export function mockPhotoUrl(publicId, seq) {
  return `https://cdn.handygrid.test/avatars/${publicId}-${seq}.jpg`
}

/**
 * Photo upload rules (flow 7: client-side crop ≤2 MB, server AUTHORITATIVE).
 * Pure: the handler calls it, the unit tests pin it, the browser e2e walks
 * the real multipart round-trip.
 * @param {{ name?: string, type?: string, size?: number }} file
 * @returns {{ field: string, message: string }[]} Empty when valid.
 */
export function validatePhotoFile(file) {
  if (!file || typeof file === 'string')
    return [{ field: 'file', message: 'Choose a photo to upload.' }]
  if (!/^image\/(jpeg|png|webp)$/.test(file.type ?? ''))
    return [{ field: 'file', message: 'Photos must be JPG, PNG or WebP.' }]
  if ((file.size ?? 0) > 2 * 1024 * 1024)
    return [{ field: 'file', message: 'Photos must be 2 MB or smaller.' }]
  return []
}

/** Test seam: reset every account store between unit runs. */
export function resetAccountStores() {
  accountOverrides.clear()
  accountData.clear()
  liveSessions.clear()
  try {
    window.localStorage.removeItem(OVERRIDES_KEY)
    window.localStorage.removeItem(DATA_KEY)
  } catch {
    /* storage unavailable */
  }
}
