// MSW handler set behind the adapter (ADR-005). Every shape here is ASSUMED
// per docs/frontend/auth-api-needs.md until Swagger confirms it; the login
// response mirrors GET /users/me exactly so the auth context has one user
// shape (grill Q23).
//
// Mock session notes (dev/test only, never a production bundle):
// - MSW cannot manage the real httpOnly refresh cookie, and service-worker
//   handlers have no `document`, so the session is modelled by an in-worker
//   flag (see setMockSession): login opens it, logout closes it, boot refresh
//   and /users/me require it — a fresh dev profile starts signed out, exactly
//   like a browser without the cookie.
// - Mock credentials: demo@handygrid.test / Password123! (ACTIVE customer),
//   provider@handygrid.test / Password123! (ACTIVE customer + provider),
//   admin@handygrid.test / Password123! (ACTIVE admin),
//   pending@handygrid.test / Password123! (PENDING + unverified: login
//   answers 403 ACCOUNT_PENDING and sends the user to verify),
//   suspended@handygrid.test / Password123! (SUSPENDED, status screen),
//   challenge@handygrid.test / Password123! (202 LOGIN-challenge branch),
//   admin@handygrid.com / any password of 8 or more characters (dedicated
//   admin sign in, SUPER_ADMIN; every other admin login attempt is the
//   generic 401).
//   After 3 consecutive failures an identifier gets 429 + Retry-After: 30.
// - Password reset dev tokens: `reset-valid-token` (demo@handygrid.test, ONE
//   use, actually changes that account's password) and `reset-expired-token`
//   (models EXPIRED); every other token is INVALID/USED -> 410.
import { http, HttpResponse } from 'msw'
import {
  accountAddresses,
  accountOverrides,
  accountPreferences,
  accountSessions,
  applyDefault,
  citiesForRegionId,
  currentAccountKey,
  mockPhotoUrl,
  mutateSessions,
  overrideUser,
  validateAddress,
  validatePhotoFile,
  writeAddresses,
  writePreferences,
  REGIONS,
  saveUserOverride,
} from './accountStore'

/** Photo upload sequence per account (stable mock CDN URLs). */
const photoSeqs = new Map()

let issued = 0
const nextAccessToken = () => `mock-access-token-${(issued += 1)}`

/** Visible to tests so they can assert which Bearer token actually travelled. */
export let lastSeenAuthorization = null

// Mock session lifecycle (dev/test only): MSW cannot manage the real httpOnly
// refresh cookie, and handlers run in each PAGE's context (the service worker
// only proxies), so module state would be per-tab. This localStorage marker
// models "the browser holds a refresh cookie": shared by every same-origin
// tab of the profile, like the real cookie — login opens the session, logout
// closes it, boot refresh and /users/me require it. It is a plain flag, never
// a token. In node tests it is jsdom storage: setMockSession(true/false) in
// beforeEach to pin the starting point.
const MOCK_SESSION_KEY = 'hg_mock_session'
// The signed-in identity (PR #7 role shells): login records the key,
// /users/me resolves it, sign-out clears it. Absent -> demo@, which is what
// every pre-PR-7 test pins via setMockSession(true).
const MOCK_USER_KEY = 'hg_mock_user'

function mockSessionActive() {
  try {
    return window.localStorage.getItem(MOCK_SESSION_KEY) === '1'
  } catch {
    return false
  }
}

/** Strip the mock-only password stash before a user object is returned. */
function stripMockPassword(user) {
  if (!user?.mockPassword) return user
  const { mockPassword: _stash, ...rest } = user
  return rest
}

/** @returns {object} the user with a fresh account status + verification stamp */
function withStatus(user, accountStatus, emailVerifiedAt) {
  const { mockPassword: _stash, ...rest } = user
  return { ...rest, accountStatus, emailVerifiedAt }
}

/** Verified when either email or phone is confirmed (mirrors the backend). */
function isVerifiedMock(user) {
  return Boolean(user && (user.emailVerifiedAt || user.phoneVerifiedAt))
}

/** Test seam: pin the mock session state before a test boots. */
export function setMockSession(active) {
  try {
    if (!active) window.localStorage.removeItem(MOCK_USER_KEY)
    if (active) {
      window.localStorage.setItem(MOCK_SESSION_KEY, '1')
    } else {
      window.localStorage.removeItem(MOCK_SESSION_KEY)
    }
  } catch {
    // Storage unavailable (private mode): the flag simply stays unset.
  }
}

/** @type {Record<string, import('../authService').AuthUser>} */
const MOCK_USERS = {
  'demo@handygrid.test': {
    publicId: 'usr_mock_demo',
    email: 'demo@handygrid.test',
    phone: '+233241234567',
    firstName: 'Kofi',
    lastName: 'Mensah',
    profileImageUrl: null,
    accountStatus: 'ACTIVE',
    emailVerifiedAt: '2026-11-01T09:00:00Z',
    phoneVerifiedAt: null,
    roles: ['CUSTOMER'],
    permissions: [],
  },
  'provider@handygrid.test': {
    publicId: 'usr_mock_provider',
    email: 'provider@handygrid.test',
    phone: '+233201234567',
    firstName: 'Ama',
    lastName: 'Boateng',
    profileImageUrl: null,
    accountStatus: 'ACTIVE',
    emailVerifiedAt: '2026-11-05T10:00:00Z',
    phoneVerifiedAt: null,
    roles: ['CUSTOMER', 'PROVIDER'],
    permissions: [],
    providerVerificationStatus: 'PENDING',
  },
  'pending@handygrid.test': {
    publicId: 'usr_mock_pending',
    email: 'pending@handygrid.test',
    phone: '+233271234567',
    firstName: 'Yaw',
    lastName: 'Owusu',
    profileImageUrl: null,
    accountStatus: 'PENDING',
    emailVerifiedAt: null,
    phoneVerifiedAt: null,
    roles: ['CUSTOMER'],
    permissions: [],
  },
  'suspended@handygrid.test': {
    publicId: 'usr_mock_suspended',
    email: 'suspended@handygrid.test',
    phone: '+233281234567',
    firstName: 'Efua',
    lastName: 'Danso',
    profileImageUrl: null,
    accountStatus: 'SUSPENDED',
    emailVerifiedAt: '2026-11-10T11:00:00Z',
    phoneVerifiedAt: null,
    roles: ['CUSTOMER'],
    permissions: [],
  },
  // One admin identity (single admin role): carries every administration
  // privilege, so the admin portal gate and its audited actions are covered.
  'admin@handygrid.test': {
    publicId: 'usr_mock_admin',
    email: 'admin@handygrid.test',
    phone: '+233291234567',
    firstName: 'Kwabena',
    lastName: 'Asante',
    profileImageUrl: null,
    accountStatus: 'ACTIVE',
    emailVerifiedAt: '2026-11-02T08:00:00Z',
    phoneVerifiedAt: null,
    roles: ['ADMIN'],
    permissions: [],
  },
}

const MOCK_PASSWORD = 'Password123!'

// Dedicated admin sign in mock (dev/test only). The admin login handler
// accepts admin@handygrid.com with any password of 8 or more characters and
// returns this profile with the fixed mock admin token. Admin API handlers
// below require that exact Bearer token, mirroring the backend separation
// between customer and admin tokens.
const MOCK_ADMIN_TOKEN = 'mock-admin-token'
const MOCK_ADMIN = {
  id: 'adm_mock_super_admin',
  email: 'admin@handygrid.com',
  firstName: 'Kwabena',
  lastName: 'Asante',
  role: 'SUPER_ADMIN',
}
const ADMIN_INVALID_CREDENTIALS = {
  code: 'INVALID_CREDENTIALS',
  detail: 'Invalid email or password.',
  title: 'Unauthorized',
  errors: [],
}
const adminUnauthorized = () =>
  HttpResponse.json(ADMIN_INVALID_CREDENTIALS, { status: 401 })
const hasMockAdminToken = (request) =>
  request.headers.get('authorization') === `Bearer ${MOCK_ADMIN_TOKEN}`

// Login identifier index: email (lower-cased) and E.164 phone both resolve a
// user; 'challenge@handygrid.test' exercises the modelled 202 branch (A-13).
const PHONE_INDEX = new Map(
  Object.values(MOCK_USERS).map((user) => [user.phone, user]),
)
const CHALLENGE_IDENTIFIER = 'challenge@handygrid.test'

// Conservative dev rate limit: after 3 consecutive failures for an
// identifier, further attempts get 429 + Retry-After until one succeeds.
const failedAttempts = new Map()

// Register: 3 failed attempts per email, then 429.
const registerFailures = new Map()

// Forgot/reset: per-email forgot windows (3 per 60s), one-use reset tokens,
// and password overrides (a reset actually changes the demo password).
const forgotWindows = new Map()
const forgotCounts = new Map()
const usedResetTokens = new Set()
const passwordOverrides = new Map()

// Verify-email: per-email failed attempts (429 after 3) and the emails this
// session verified with the dev code. Resend keeps a 60s window per target.
// `registeredUsers` makes the register -> verify -> login journey real:
// register stores a PENDING user, verification flips them to ACTIVE. The
// store persists to localStorage (like the session flag) so a full page
// load — the e2e flows do it — keeps the journey state; each browser
// context starts clean.
const verifyFailures = new Map()
const resendWindow = new Map()
const REGISTERED_KEY = 'hg-mock-registered'
// Mock-only: the registered account's password (never part of any response).
const registeredPasswords = new Map()
const registeredUsers = loadRegistered()

function loadRegistered() {
  try {
    const raw = window.localStorage.getItem(REGISTERED_KEY)
    return raw ? new Map(JSON.parse(raw)) : new Map()
  } catch {
    return new Map()
  }
}

function persistRegistered() {
  try {
    // Dev-only storage with fake data keeps the journey real across a full
    // page load; the stash is stripped from every RESPONSE instead.
    window.localStorage.setItem(REGISTERED_KEY, JSON.stringify([...registeredUsers]))
  } catch {
    // Storage unavailable: state stays in-memory for this page only.
  }
}

/** Test seam: wipe the registered-account store between tests. */
export function resetMockRegistered() {
  registeredUsers.clear()
  registeredPasswords.clear()
  try {
    window.localStorage.removeItem(REGISTERED_KEY)
  } catch {
    // See persistRegistered.
  }
}

/** 401 for a closed session, else { key, user } for the account handlers. */
function guarded() {
  if (!mockSessionActive()) {
    return { response: HttpResponse.json({ code: 'SESSION_EXPIRED' }, { status: 401 }) }
  }
  const key = currentAccountKey()
  const user = overrideUser(key, MOCK_USERS)
  if (!user || user.accountStatus !== 'ACTIVE' || !isVerifiedMock(user)) {
    return { response: HttpResponse.json({ code: 'SESSION_EXPIRED' }, { status: 401 }) }
  }
  return { key, user }
}

/** A 422 with inline field errors (the account forms map them inline). */
const badRequest = (errors) =>
  HttpResponse.json({ code: 'VALIDATION_ERROR', errors }, { status: 422 })

export const handlers = [
  // Health check for the foundation (also the apiClient test seam).
  http.get('/api/v1/health', () =>
    HttpResponse.json({ status: 'ok', service: 'handygrid-mock' }),
  ),

  // Public auth capabilities: local mock mirrors log-codes mode, so both
  // Email and SMS verification channels can deliver.
  http.get('/api/v1/auth/capabilities', () =>
    HttpResponse.json({
      emailConfigured: true,
      smsConfigured: false,
      emailAvailable: true,
      smsAvailable: true,
      otpLogCodes: true,
      channels: ['EMAIL', 'SMS'],
    }),
  ),

  // POST /auth/login — ASSUMED shape: { identifier, password } -> LoginResponse.
  // Generic 401: never reveals which part was wrong (no account enumeration).
  http.post('/api/v1/auth/login', async ({ request }) => {
    const { identifier, password } = await request.json()
    const key = String(identifier).toLowerCase()
    const seededUser =
      overrideUser(key, MOCK_USERS) ??
      PHONE_INDEX.get(identifier) ??
      undefined
    // Session-registered users: PENDING until the dev code verifies them,
    // ACTIVE after — register never logs in (grill Q5). Their password is
    // the one they registered with (stored mock-only, never in a response).
    // Unverified users log in successfully (emailVerifiedAt: null) in every
    // state; the client banner prompts verification and the real backend
    // guards restricted mutations with 403 EMAIL_NOT_VERIFIED.
    const registeredUser = registeredUsers.get(key)
    const user = stripMockPassword(seededUser) ?? stripMockPassword(registeredUser)
    const expectedPassword =
      passwordOverrides.get(key) ??
      (seededUser
        ? MOCK_PASSWORD
        : (registeredPasswords.get(key) ?? registeredUser?.mockPassword ?? MOCK_PASSWORD))

    if (key === CHALLENGE_IDENTIFIER && password === MOCK_PASSWORD) {
      // 202 challenge branch (grill Q20 / api-needs A-13): modelled, not v1 UI.
      return HttpResponse.json(
        { challenge: { channel: 'EMAIL', purpose: 'LOGIN' } },
        { status: 202 },
      )
    }
    if (!user || password !== expectedPassword) {
      if ((failedAttempts.get(key) ?? 0) >= 3) {
        return HttpResponse.json(
          { code: 'RATE_LIMITED' },
          { status: 429, headers: { 'Retry-After': '30' } },
        )
      }
      failedAttempts.set(key, (failedAttempts.get(key) ?? 0) + 1)
      return HttpResponse.json({ code: 'INVALID_CREDENTIALS' }, { status: 401 })
    }
    if (!isVerifiedMock(user)) {
      // Password checked out, but no session until email or phone verifies.
      return HttpResponse.json(
        {
          code: 'ACCOUNT_PENDING',
          detail: 'Verify your email or phone number to sign in.',
          title: 'Verify your email or phone number to sign in.',
          errors: [],
          email: user.email,
        },
        { status: 403 },
      )
    }
    failedAttempts.delete(key)
    setMockSession(true)
    window.localStorage.setItem(MOCK_USER_KEY, user.email.toLowerCase())
    return HttpResponse.json({ accessToken: nextAccessToken(), user })
  }),

  // POST /auth/verify-registration — completes sign-up verification over
  // EMAIL or SMS with dev code 123456, marks that channel verified and
  // returns a real session so the verified user lands in their dashboard.
  http.post('/api/v1/auth/verify-registration', async ({ request }) => {
    const body = await request.json()
    const email = String(body?.email ?? '').trim().toLowerCase()
    const code = String(body?.code ?? '')
    const channel = String(body?.channel ?? 'EMAIL').toUpperCase()

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return badRequest([{ field: 'email', message: 'Enter a valid email address.' }])
    }
    if (channel !== 'EMAIL' && channel !== 'SMS') {
      return badRequest([{ field: 'channel', message: 'Choose how you want to get your code.' }])
    }
    if (!/^\d{6}$/.test(code)) {
      return badRequest([{ field: 'code', message: 'Enter the 6-digit code we sent you.' }])
    }
    if (code === '000000') {
      return HttpResponse.json({ code: 'VERIFICATION_EXPIRED' }, { status: 410 })
    }
    const known =
      overrideUser(email, MOCK_USERS) ??
      registeredUsers.get(email) ??
      accountOverrides.get(email)
    if (known && channel === 'EMAIL' && known.emailVerifiedAt) {
      return HttpResponse.json({ code: 'VERIFICATION_ALREADY_USED' }, { status: 409 })
    }
    if (known && channel === 'SMS' && known.phoneVerifiedAt) {
      return HttpResponse.json({ code: 'VERIFICATION_ALREADY_USED' }, { status: 409 })
    }
    if (code !== '123456') {
      if ((verifyFailures.get(email) ?? 0) >= 3) {
        return HttpResponse.json(
          { code: 'RATE_LIMITED' },
          { status: 429, headers: { 'Retry-After': '30' } },
        )
      }
      verifyFailures.set(email, (verifyFailures.get(email) ?? 0) + 1)
      return badRequest([
        { field: 'code', message: 'That code is not right. Check it and try again.' },
      ])
    }
    verifyFailures.delete(email)
    const now = new Date().toISOString()
    const base = known ?? {
      publicId: `verify-${email.replace(/[^a-z0-9]/g, '').slice(0, 16)}`,
      email,
      phone: '+233241234567',
      firstName: 'Journey',
      lastName: 'Tester',
      profileImageUrl: null,
      accountStatus: 'ACTIVE',
      emailVerifiedAt: null,
      phoneVerifiedAt: null,
      roles: ['CUSTOMER'],
      permissions: [],
    }
    const { mockPassword: _stash, ...cleanBase } = base
    const updated = {
      ...cleanBase,
      accountStatus: cleanBase.accountStatus === 'PENDING' ? 'ACTIVE' : cleanBase.accountStatus,
      ...(channel === 'EMAIL'
        ? { emailVerifiedAt: now }
        : { phoneVerifiedAt: now }),
    }
    if (registeredUsers.has(email)) {
      registeredUsers.set(email, updated)
      persistRegistered()
    } else if (overrideUser(email, MOCK_USERS) || accountOverrides.has(email)) {
      saveUserOverride(email, updated)
    }
    // Unknown emails stay synthetic in this mock (the real backend answers
    // 404); known seeded/registered accounts are persisted above.
    setMockSession(true)
    window.localStorage.setItem(MOCK_USER_KEY, email)
    return HttpResponse.json({
      accessToken: nextAccessToken(),
      expiresIn: 900,
      user: updated,
    })
  }),

  // POST /auth/verify-email — A-1: { email, code } -> 204. Dev codes
  // (documented in README + the PR description): `123456` succeeds; `000000`
  // simulates EXPIRED (410). Already-verified emails (any MOCK_USERS entry)
  // get 409 VERIFICATION_ALREADY_USED. 3 failed attempts per email -> 429.
  http.post('/api/v1/auth/verify-email', async ({ request }) => {
    const body = await request.json()
    // EMAIL_CHANGE purpose (A-6, PR #8): confirm the CURRENT user's pending
    // email and re-key the account. One handler: MSW resolves the first
    // matching route, so the branches live together.
    if (body?.purpose === 'EMAIL_CHANGE') {
      const guard = guarded()
      if (guard.response) return guard.response
      const newKey = String(body.email ?? '').toLowerCase()
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(newKey) || !/^\d{6}$/.test(String(body.code ?? '')))
        return badRequest([{ field: 'code', message: 'Enter the 6-digit code from your email.' }])
      if (body.code === '000000')
        return HttpResponse.json({ code: 'VERIFICATION_EXPIRED' }, { status: 410 })
      if (body.code !== '123456')
        return badRequest([{ field: 'code', message: 'That code is not right. Check it and try again.' }])
      const moved = passwordOverrides.get(guard.key)
      if (moved !== undefined) {
        passwordOverrides.set(newKey, moved)
        passwordOverrides.delete(guard.key)
      }
      const updated = {
        ...guard.user,
        email: newKey,
        emailVerifiedAt: new Date().toISOString(),
      }
      saveUserOverride(newKey, updated, guard.key)
      window.localStorage.setItem(MOCK_USER_KEY, newKey)
      return new HttpResponse(null, { status: 204 })
    }

    const { email, code } = body
    const key = String(email ?? '').toLowerCase()

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(key) || !/^\d{6}$/.test(String(code ?? ''))) {
      return HttpResponse.json(
        {
          code: 'VALIDATION_ERROR',
          errors: [{ field: 'code', message: 'Enter the 6-digit code from your email.' }],
        },
        { status: 422 },
      )
    }
    if (code === '000000') {
      return HttpResponse.json({ code: 'VERIFICATION_EXPIRED' }, { status: 410 })
    }
    // Already-verified identities model the already-used dead-end (the
    // seeded verified users, and a session user whose code was consumed).
    // Unverified identities — e.g. the seeded pending user, now able to log
    // in — verify normally with the dev code.
    const knownUser = overrideUser(key, MOCK_USERS) ?? registeredUsers.get(key)
    if (knownUser?.emailVerifiedAt) {
      return HttpResponse.json({ code: 'VERIFICATION_ALREADY_USED' }, { status: 409 })
    }
    if (code !== '123456') {
      if ((verifyFailures.get(key) ?? 0) >= 3) {
        return HttpResponse.json(
          { code: 'RATE_LIMITED' },
          { status: 429, headers: { 'Retry-After': '30' } },
        )
      }
      verifyFailures.set(key, (verifyFailures.get(key) ?? 0) + 1)
      return HttpResponse.json(
        {
          code: 'VALIDATION_ERROR',
          errors: [{ field: 'code', message: 'That code is not right. Check it and try again.' }],
        },
        { status: 422 },
      )
    }
    verifyFailures.delete(key)
    // Verification outlives a reload: flip the stored user to ACTIVE.
    const stored = registeredUsers.get(key)
    if (stored) {
      registeredUsers.set(key, withStatus(stored, 'ACTIVE', new Date().toISOString()))
      persistRegistered()
    } else if (knownUser) {
      saveUserOverride(key, withStatus(knownUser, 'ACTIVE', new Date().toISOString()))
    }
    return new HttpResponse(null, { status: 204 })
  }),

  // POST /auth/password/forgot — flow 4: { email } -> the SAME neutral 200
  // whether or not the account exists (no enumeration). The 429 window is
  // per email REGARDLESS of existence (a rate limit that skipped unknown
  // addresses would enumerate them): 3 requests per 60s -> 429 + Retry-After.
  http.post('/api/v1/auth/password/forgot', async ({ request }) => {
    const { email } = await request.json()
    const key = String(email ?? '').toLowerCase()

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(key)) {
      return HttpResponse.json(
        {
          code: 'VALIDATION_ERROR',
          errors: [{ field: 'email', message: 'Enter the email address you registered with.' }],
        },
        { status: 422 },
      )
    }
    const now = Date.now()
    const window = forgotWindows.get(key) ?? 0
    if (now - window < 60_000 && forgotCounts.get(key) >= 3) {
      return HttpResponse.json(
        { code: 'RATE_LIMITED' },
        { status: 429, headers: { 'Retry-After': '30' } },
      )
    }
    if (now - window >= 60_000) {
      forgotWindows.set(key, now)
      forgotCounts.set(key, 0)
    }
    forgotCounts.set(key, (forgotCounts.get(key) ?? 0) + 1)
    // Neutral body: no account details, no "if not found" branches.
    return HttpResponse.json({
      message: 'If an account exists for this address, a reset link is on its way.',
    })
  }),

  // POST /auth/password/reset — A-4: { token, newPassword } -> 204; invalid/
  // expired/used tokens -> 410 + the recovery path; the server is
  // authoritative on composition (422 field errors). Dev tokens (README):
  // `reset-valid-token` (bound to demo@handygrid.test, ONE use) and
  // `reset-expired-token` (models EXPIRED); anything else is INVALID/USED.
  // Success changes the demo password (so the e2e can sign in with the new
  // one) and revokes the mock session per the API's behaviour.
  http.post('/api/v1/auth/password/reset', async ({ request }) => {
    const { token, newPassword } = await request.json()

    if (!token || !newPassword) {
      return HttpResponse.json(
        {
          code: 'VALIDATION_ERROR',
          errors: [{ field: 'password', message: 'Enter a new password.' }],
        },
        { status: 422 },
      )
    }
    if (String(newPassword).length < 8) {
      // Server-authoritative composition (Q-8): the client checklist is a
      // courtesy, this is the rule.
      return HttpResponse.json(
        {
          code: 'VALIDATION_ERROR',
          errors: [{ field: 'password', message: 'Use at least 8 characters.' }],
        },
        { status: 422 },
      )
    }
    if (token === 'reset-expired-token') {
      return HttpResponse.json({ code: 'RESET_TOKEN_EXPIRED' }, { status: 410 })
    }
    if (token !== 'reset-valid-token' || usedResetTokens.has(token)) {
      return HttpResponse.json({ code: 'RESET_TOKEN_INVALID' }, { status: 410 })
    }
    // One use only; consumed even if the login that follows never happens.
    usedResetTokens.add(token)
    passwordOverrides.set('demo@handygrid.test', newPassword)
    // Other sessions are revoked per the API (A-4): kill the shared mock
    // session so other tabs learn about it on their next call.
    setMockSession(false)
    return new HttpResponse(null, { status: 204 })
  }),

  // POST /auth/resend — A-3: { channel, purpose, target } ->
  // { retryAfterSeconds }. The response arms the client cooldown; the mock
  // keeps its own 60s window and 429s a resend inside it (the server is the
  // authority on cadence; the client just displays it).
  http.post('/api/v1/auth/resend', async ({ request }) => {
    const { channel, purpose, target } = await request.json()
    if (!channel || !purpose || !target) {
      return HttpResponse.json(
        {
          code: 'VALIDATION_ERROR',
          errors: [{ field: 'target', message: 'We need somewhere to send the code.' }],
        },
        { status: 422 },
      )
    }
    const key = `${channel}:${purpose}:${String(target).toLowerCase()}`
    const now = Date.now()
    const last = resendWindow.get(key) ?? 0
    if (now - last < 60_000) {
      return HttpResponse.json(
        { code: 'RATE_LIMITED', retryAfterSeconds: 60 },
        { status: 429, headers: { 'Retry-After': '60' } },
      )
    }
    resendWindow.set(key, now)
    return HttpResponse.json({ retryAfterSeconds: 60 })
  }),

  // POST /auth/register — B-1 extended with the optional provider object.
  // Register never logs in (grill Q5): 201 -> PENDING + next step. 422 maps
  // field-by-field; 409 distinguishes EMAIL_TAKEN from PHONE_TAKEN; 429
  // after 3 failed attempts per email.
  http.post('/api/v1/auth/register', async ({ request }) => {
    const body = await request.json()
    const email = String(body.email ?? '').toLowerCase()

    const fieldErrors = []
    const push = (field, message) => fieldErrors.push({ field, message })
    if (!body.firstName || String(body.firstName).trim().length > 60) {
      push('firstName', 'Enter your first name (up to 60 characters).')
    }
    if (!body.lastName || String(body.lastName).trim().length > 60) {
      push('lastName', 'Enter your last name (up to 60 characters).')
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      push('email', 'Enter a valid email address.')
    }
    if (!/^\+233\d{9}$/.test(String(body.phone ?? ''))) {
      push('phone', 'Enter a valid Ghana phone number.')
    }
    if (
      typeof body.password !== 'string' ||
      body.password.length < 8 ||
      body.password.length > 64
    ) {
      push('password', 'Use 8 to 64 characters.')
    }
    if (!body.consentAcceptedAt) {
      push('consent', 'Accept the terms to continue.')
    }
    if (body.provider) {
      const { providerType, displayName, businessName, yearsOfExperience } = body.provider
      if (providerType !== 'INDIVIDUAL' && providerType !== 'BUSINESS') {
        push('providerType', 'Choose your provider type.')
      }
      if (!displayName || String(displayName).trim().length > 60) {
        push('displayName', 'Enter a display name (up to 60 characters).')
      }
      if (providerType === 'BUSINESS' && !String(businessName ?? '').trim()) {
        push('businessName', 'Enter your business name.')
      }
      if (
        !Number.isInteger(yearsOfExperience) ||
        yearsOfExperience < 0 ||
        yearsOfExperience > 60
      ) {
        push('yearsOfExperience', 'Enter your years of experience (0 to 60).')
      }
    }

    if (fieldErrors.length > 0) {
      if ((registerFailures.get(email) ?? 0) >= 3) {
        return HttpResponse.json(
          { code: 'RATE_LIMITED' },
          { status: 429, headers: { 'Retry-After': '30' } },
        )
      }
      registerFailures.set(email, (registerFailures.get(email) ?? 0) + 1)
      return HttpResponse.json(
        { code: 'VALIDATION_ERROR', errors: fieldErrors },
        { status: 422 },
      )
    }
    // Taken email vs taken phone are distinct 409s (matching the backend
    // codes/messages): email wins when both collide. The phone index spans
    // the seeded identities, session-registered users, and any account
    // override (e.g. after a phone change).
    const phone = String(body.phone ?? '')
    const phoneTaken = [
      ...Object.keys(MOCK_USERS).map((seedKey) => overrideUser(seedKey, MOCK_USERS)),
      ...registeredUsers.values(),
      ...accountOverrides.values(),
    ].some((candidate) => candidate?.phone === phone)
    if (MOCK_USERS[email] || registeredUsers.has(email) || accountOverrides.has(email)) {
      return HttpResponse.json(
        { code: 'EMAIL_TAKEN', detail: 'This email already has an account.' },
        { status: 409 },
      )
    }
    if (phoneTaken) {
      return HttpResponse.json(
        {
          code: 'PHONE_TAKEN',
          detail: 'This phone number already has an account.',
        },
        { status: 409 },
      )
    }
    registerFailures.delete(email)
    // Stored as PENDING: login recognises the account, verification flips
    // it to ACTIVE (see the login + verify-email handlers). The password is
    // kept out of the user object — it never travels in a response.
    registeredPasswords.set(email, body.password)
    registeredUsers.set(email, {
      publicId: `reg-${email.replace(/[^a-z0-9]/g, '').slice(0, 16)}`,
      email,
      phone: body.phone,
      firstName: String(body.firstName).trim(),
      lastName: String(body.lastName).trim(),
      profileImageUrl: null,
      accountStatus: 'PENDING',
      emailVerifiedAt: null,
      phoneVerifiedAt: null,
      roles: body.provider ? ['CUSTOMER', 'PROVIDER'] : ['CUSTOMER'],
      permissions: [],
      mockPassword: body.password, // never returned; persisted for the gate
    })
    persistRegistered()
    return HttpResponse.json(
      { status: 'PENDING', nextStep: 'EMAIL_VERIFICATION' },
      { status: 201 },
    )
  }),

  // POST /auth/refresh — ASSUMED: the httpOnly cookie travels automatically;
  // succeeds only while a mock session is open (see setMockSession above).
  http.post('/api/v1/auth/refresh', () => {
    if (!mockSessionActive()) {
      return HttpResponse.json({ code: 'SESSION_EXPIRED' }, { status: 401 })
    }
    const key = currentAccountKey()
    const user = stripMockPassword(
      overrideUser(key, MOCK_USERS) ??
        registeredUsers.get(key) ??
        accountOverrides.get(key) ??
        MOCK_USERS['demo@handygrid.test'],
    )
    if (!isVerifiedMock(user)) {
      return HttpResponse.json({ code: 'SESSION_EXPIRED' }, { status: 401 })
    }
    return HttpResponse.json({ accessToken: nextAccessToken(), expiresIn: 900 })
  }),

  // POST /auth/logout — revokes the session; the cookie is cleared by the API.
  http.post('/api/v1/auth/logout', () => {
    setMockSession(false)
    return new HttpResponse(null, { status: 204 })
  }),

  // POST /admin/auth/login — dedicated admin sign in. Only
  // admin@handygrid.com with a password of 8 or more characters succeeds.
  // Unknown accounts, non-admin accounts (ama.mensah@example.com) and wrong
  // passwords all get the same generic 401, never an existence leak.
  http.post('/api/v1/admin/auth/login', async ({ request }) => {
    const body = await request.json().catch(() => ({}))
    const email = String(body?.email ?? '').trim().toLowerCase()
    const password = String(body?.password ?? '')
    if (email === MOCK_ADMIN.email && password.length >= 8) {
      return HttpResponse.json({
        accessToken: MOCK_ADMIN_TOKEN,
        expiresInSeconds: 900,
        admin: { ...MOCK_ADMIN },
      })
    }
    return adminUnauthorized()
  }),

  // GET /admin/auth/me — the admin profile for a valid mock admin token.
  http.get('/api/v1/admin/auth/me', ({ request }) => {
    if (!hasMockAdminToken(request)) return adminUnauthorized()
    return HttpResponse.json({ ...MOCK_ADMIN })
  }),

  // POST /admin/auth/logout — best effort sign out, always 204 in the mock.
  http.post('/api/v1/admin/auth/logout', () =>
    new HttpResponse(null, { status: 204 }),
  ),

  // GET /admin/metrics — admin dashboard figures. Requires the mock admin
  // Bearer token so customer tokens are rejected, mirroring the backend.
  // Zero shape matches the adminService defaults.
  http.get('/api/v1/admin/metrics', ({ request }) => {
    if (!hasMockAdminToken(request)) return adminUnauthorized()
    return HttpResponse.json({
      totalCustomers: 0,
      totalProviders: 0,
      verifiedProviders: 0,
      pendingProviders: 0,
      rejectedProviders: 0,
      totalBookings: 0,
      pendingBookings: 0,
      activeBookings: 0,
      completedBookings: 0,
      cancelledBookings: 0,
      totalRevenue: 0,
      totalCommission: 0,
      pendingPayouts: 0,
      openDisputes: 0,
    })
  }),

  // GET /users/me — the identity source; needs an open mock session (tests
  // override this handler for specific identities). Records the Bearer it
  // received so single-flight tests can assert the retried token.
  http.get('/api/v1/users/me', ({ request }) => {
    lastSeenAuthorization = request.headers.get('authorization')
    if (!mockSessionActive()) {
      return HttpResponse.json({ code: 'SESSION_EXPIRED' }, { status: 401 })
    }
    // Resolve the identity login recorded: seeded users by key, registered
    // users as stored (PENDING + unverified until the dev code flips them).
    // Fallback: demo@ (what setMockSession(true) alone always meant).
    const key = currentAccountKey()
    const seeded = overrideUser(key, MOCK_USERS)
    const registered = registeredUsers.get(key)
    const user =
      stripMockPassword(seeded) ??
      stripMockPassword(registered) ??
      accountOverrides.get(key) ??
      MOCK_USERS['demo@handygrid.test']
    if (!isVerifiedMock(user)) {
      return HttpResponse.json({ code: 'SESSION_EXPIRED' }, { status: 401 })
    }
    return HttpResponse.json(user)
  }),

  // ─── Account area (PR #8) ──────────────────────────────────────────────
  // All of these require the open mock session and resolve the CURRENT user
  // (currentAccountKey + overrides), so mutations persist through /users/me
  // and survive reloads (accountStore header).

  // PATCH /users/me (K-7) — names (+ phone raw; phone CHANGES go through the
  // OTP flow, so the PATCH rejects a different phone — honest server rule).
  http.patch('/api/v1/users/me', async ({ request }) => {
    const guard = guarded()
    if (guard.response) return guard.response
    const body = await request.json()
    const errors = []
    const firstName = String(body?.firstName ?? guard.user.firstName ?? '').trim()
    const lastName = String(body?.lastName ?? guard.user.lastName ?? '').trim()
    if (firstName.length < 1 || firstName.length > 60)
      errors.push({ field: 'firstName', message: 'First name (1 to 60 characters).' })
    if (lastName.length < 1 || lastName.length > 60)
      errors.push({ field: 'lastName', message: 'Last name (1 to 60 characters).' })
    if (body?.phone !== undefined && body.phone !== guard.user.phone)
      errors.push({ field: 'phone', message: 'Phone changes need a code. Use the phone change flow.' })
    if (errors.length) return badRequest(errors)
    const updated = { ...guard.user, firstName, lastName }
    saveUserOverride(guard.key, updated)
    return HttpResponse.json(updated)
  }),

  // POST /auth/password/change (A-5) — wrong current password is a 422 inline
  // field error (it names the field; no enumeration risk: session required).
  http.post('/api/v1/auth/password/change', async ({ request }) => {
    const guard = guarded()
    if (guard.response) return guard.response
    const { currentPassword, newPassword } = await request.json()
    const errors = []
    const expected =
      passwordOverrides.get(guard.key) ??
      (overrideUser(guard.key, MOCK_USERS) ? MOCK_PASSWORD : undefined) ??
      (registeredPasswords.get(guard.key) ?? registeredUsers.get(guard.key)?.mockPassword ?? MOCK_PASSWORD)
    if (currentPassword !== expected)
      errors.push({ field: 'currentPassword', message: 'That password is not right.' })
    if (String(newPassword ?? '').length < 8 || String(newPassword ?? '').length > 64)
      errors.push({ field: 'newPassword', message: 'New password: 8 to 64 characters.' })
    if (errors.length) return badRequest(errors)
    passwordOverrides.set(guard.key, newPassword)
    return new HttpResponse(null, { status: 204 })
  }),

  // POST /auth/email/change (A-6) — sends the EMAIL_CHANGE code (dev: 123456).
  http.post('/api/v1/auth/email/change', async ({ request }) => {
    const guard = guarded()
    if (guard.response) return guard.response
    const { newEmail } = await request.json()
    const key = String(newEmail ?? '').toLowerCase()
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(key))
      return badRequest([{ field: 'newEmail', message: 'Enter a valid email address.' }])
    if (overrideUser(key, MOCK_USERS) || registeredUsers.get(key))
      return badRequest([{ field: 'newEmail', message: 'That email already has an account.' }])
    return new HttpResponse(null, { status: 204 })
  }),

  // POST /auth/phone/change (A-7) — sends the PHONE_CHANGE code (SMS; dev 123456).
  http.post('/api/v1/auth/phone/change', async ({ request }) => {
    const guard = guarded()
    if (guard.response) return guard.response
    const { newPhone } = await request.json()
    if (!/^\+233\d{9}$/.test(String(newPhone ?? '').replace(/[\s-]/g, '')))
      return badRequest([{ field: 'newPhone', message: 'Enter a Ghana phone number, e.g. +233 24 123 4567.' }])
    return new HttpResponse(null, { status: 204 })
  }),

  // POST /auth/verify-phone (A-2) — PHONE_CHANGE purpose confirms the new number.
  http.post('/api/v1/auth/verify-phone', async ({ request }) => {
    const body = await request.json()
    if (body?.purpose === 'PHONE_CHANGE') {
      const guard = guarded()
      if (guard.response) return guard.response
      if (!/^\d{6}$/.test(String(body.code ?? '')))
        return badRequest([{ field: 'code', message: 'Enter the 6-digit code we sent you.' }])
      if (body.code === '000000')
        return HttpResponse.json({ code: 'VERIFICATION_EXPIRED' }, { status: 410 })
      if (body.code !== '123456')
        return badRequest([{ field: 'code', message: 'That code is not right. Check it and try again.' }])
      const updated = {
        ...guard.user,
        phone: String(body.phone ?? '').replace(/[\s-]/g, ''),
        phoneVerifiedAt: new Date().toISOString(),
      }
      saveUserOverride(guard.key, updated)
      return new HttpResponse(null, { status: 204 })
    }
    return HttpResponse.json({ code: 'NOT_FOUND' }, { status: 404 })
  }),

  // POST /users/me/photo (A-15, ASSUMED) — multipart 'file'. Server
  // authoritative: type + ≤2 MB re-checked here. Returns a stable CDN-shaped
  // URL (mock-only); the client renders profileImageUrl as-is.
  http.post('/api/v1/users/me/photo', async ({ request }) => {
    const guard = guarded()
    if (guard.response) return guard.response
    const form = await request.formData()
    const file = form.get('file')
    const errors = validatePhotoFile(file)
    if (errors.length) return badRequest(errors)
    const seq = (photoSeqs.get(guard.key) ?? 0) + 1
    photoSeqs.set(guard.key, seq)
    const updated = {
      ...guard.user,
      profileImageUrl: mockPhotoUrl(guard.user.publicId, seq),
    }
    saveUserOverride(guard.key, updated)
    return HttpResponse.json({ profileImageUrl: updated.profileImageUrl })
  }),

  // GET/POST /users/me/addresses + PATCH/DELETE one (A-9).
  http.get('/api/v1/users/me/addresses', () => {
    const guard = guarded()
    if (guard.response) return guard.response
    return HttpResponse.json(accountAddresses(guard.key))
  }),

  http.post('/api/v1/users/me/addresses', async ({ request }) => {
    const guard = guarded()
    if (guard.response) return guard.response
    const result = validateAddress(await request.json())
    if (!result.ok) return badRequest(result.errors)
    let created
    writeAddresses(guard.key, (list) => {
      const id = `addr_${Date.now().toString(36)}`
      created = { id, ...result.value }
      // First address defaults even when the form did not ask (one default,
      // always); the response reflects what was stored.
      if (created.isDefault) return applyDefault([created, ...list], id)
      if (list.length === 0) created = { ...created, isDefault: true }
      return list.length === 0 ? [created] : [...list, created]
    })
    return HttpResponse.json(created, { status: 201 })
  }),

  http.patch('/api/v1/users/me/addresses/:id', async ({ request, params }) => {
    const guard = guarded()
    if (guard.response) return guard.response
    const existing = accountAddresses(guard.key).find((a) => a.id === params.id)
    if (!existing) return HttpResponse.json({ code: 'NOT_FOUND' }, { status: 404 })
    const result = validateAddress(await request.json(), existing)
    if (!result.ok) return badRequest(result.errors)
    let updated
    const list = writeAddresses(guard.key, (list) => {
      if (result.value.isDefault) return applyDefault(list.map((a) => (a.id === existing.id ? { ...a, ...result.value } : a)), existing.id)
      return list.map((a) => (a.id === existing.id ? { ...a, ...result.value } : a))
    })
    updated = list.find((a) => a.id === existing.id)
    return HttpResponse.json(updated)
  }),

  http.delete('/api/v1/users/me/addresses/:id', ({ params }) => {
    const guard = guarded()
    if (guard.response) return guard.response
    writeAddresses(guard.key, (list) => {
      const next = list.filter((a) => a.id !== params.id)
      if (next.length > 0 && !next.some((a) => a.isDefault)) next[0] = { ...next[0], isDefault: true }
      return next
    })
    return new HttpResponse(null, { status: 204 })
  }),

  // GET /regions + /regions/{id}/cities (A-8) — the selects' data lives here,
  // never in the client (flow 7). Public: region list changes rarely.
  http.get('/api/v1/regions', () => HttpResponse.json(REGIONS)),

  http.get('/api/v1/regions/:id/cities', ({ params }) => {
    const cities = citiesForRegionId(String(params.id))
    if (cities.length === 0)
      return HttpResponse.json({ code: 'NOT_FOUND' }, { status: 404 })
    return HttpResponse.json(cities)
  }),

  // GET /auth/sessions (A-10) — current marker included (ASSUMED; issue #10).
  http.get('/api/v1/auth/sessions', () => {
    const guard = guarded()
    if (guard.response) return guard.response
    return HttpResponse.json(accountSessions(guard.key))
  }),

  // DELETE /auth/sessions/{id} (A-11) — one other device.
  http.delete('/api/v1/auth/sessions/:id', ({ params }) => {
    const guard = guarded()
    if (guard.response) return guard.response
    if (params.id === 'sess_current')
      return badRequest([{ field: 'session', message: 'Sign out of this device from the menu above.' }])
    const before = accountSessions(guard.key).length
    const remaining = mutateSessions(guard.key, (list) => list.filter((s) => s.id !== params.id))
    if (remaining.length === before)
      return HttpResponse.json({ code: 'NOT_FOUND' }, { status: 404 })
    return new HttpResponse(null, { status: 204 })
  }),

  // POST /auth/sessions/revoke-others (A-11) — sign out everywhere else.
  http.post('/api/v1/auth/sessions/revoke-others', () => {
    const guard = guarded()
    if (guard.response) return guard.response
    mutateSessions(guard.key, (list) => list.filter((s) => s.current))
    return new HttpResponse(null, { status: 204 })
  }),

  // GET/PATCH /users/me/notification-preferences (A-14, ASSUMED — flow 7's
  // "notification-preferences hook": the shape is the mock's contract).
  http.get('/api/v1/users/me/notification-preferences', () => {
    const guard = guarded()
    if (guard.response) return guard.response
    return HttpResponse.json(accountPreferences(guard.key))
  }),

  http.patch('/api/v1/users/me/notification-preferences', async ({ request }) => {
    const guard = guarded()
    if (guard.response) return guard.response
    const next = writePreferences(guard.key, await request.json())
    return HttpResponse.json(next)
  }),

  // POST /users/me/deactivate (A-12) — password re-auth; account DEACTIVATED
  // and the session revoked (next /users/me is a 401; the client shows the
  // designed DEACTIVATED screen).
  http.post('/api/v1/users/me/deactivate', async ({ request }) => {
    const guard = guarded()
    if (guard.response) return guard.response
    const { password } = await request.json()
    const expected =
      passwordOverrides.get(guard.key) ??
      (overrideUser(guard.key, MOCK_USERS) ? MOCK_PASSWORD : undefined) ??
      (registeredPasswords.get(guard.key) ?? registeredUsers.get(guard.key)?.mockPassword ?? MOCK_PASSWORD)
    if (password !== expected)
      return badRequest([{ field: 'password', message: 'That password is not right.' }])
    const updated = { ...guard.user, accountStatus: 'DEACTIVATED' }
    saveUserOverride(guard.key, updated)
    setMockSession(false)
    return new HttpResponse(null, { status: 204 })
  }),
]
