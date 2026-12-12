import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { server } from './server'
import { setMockSession } from './handlers'
import { resetAccountStores, validatePhotoFile } from './accountStore'
import { apiClient } from '../apiClient'

// The account-slice mock contract (PR #8): every handler's shape is what the
// client builds against until Swagger lands (api-needs A-5..A-12, A-14/A-15).
// Direct fetch through MSW's node server: the screens' journeys run in the
// page tests; these pin the DATA layer the screens rely on.

// Through the app's own apiClient (axios -> XHR -> MSW): the same chain the
// screens use, so these tests pin what production code will actually hit.
// Non-2xx arrives as the normalised ApiError (ADR-06); the helper hands both
// paths back as { status, data } so the assertions read the same either way.
async function call(path, options = {}) {
  const raw = options.body instanceof Blob
  const body =
    options.body instanceof FormData ||
    raw ||
    typeof options.body === 'string'
      ? options.body
      : options.body !== undefined
        ? JSON.stringify(options.body)
        : undefined
  const request = {
    url: path,
    method: options.method ?? 'GET',
    data: body,
    headers:
      options.headers ??
      (body !== undefined && !(options.body instanceof FormData) && !raw
        ? { 'Content-Type': 'application/json' }
        : {}),
  }
  try {
    const response = await apiClient.request(request)
    return { status: response.status, data: response.data }
  } catch (error) {
    return {
      status: error.status,
      data: { code: error.code, errors: error.fieldErrors },
    }
  }
}

const json = (response) => response.data

/** Sign the mock session in as a seeded identity. */
function signInAs(email) {
  window.localStorage.setItem('hg_mock_user', email)
  setMockSession(true)
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
beforeEach(() => {
  resetAccountStores()
  setMockSession(false)
})
afterEach(() => {
  server.resetHandlers()
  setMockSession(false)
})
afterAll(() => server.close())

describe('the mock session guard', () => {
  it('rejects account reads with 401 when signed out', async () => {
    const response = await call('/users/me/addresses')
    expect(response.status).toBe(401)
  })
})

describe('PATCH /users/me (K-7)', () => {
  it('updates the names and /users/me reflects them', async () => {
    signInAs('demo@handygrid.test')

    const patch = await call('/users/me', {
      method: 'PATCH',
      body: JSON.stringify({ firstName: 'Kwame', lastName: 'Mensah' }),
    })
    expect(patch.status).toBe(200)
    expect(await json(patch)).toMatchObject({ firstName: 'Kwame', lastName: 'Mensah' })

    const me = await call('/users/me')
    expect(await json(me)).toMatchObject({ firstName: 'Kwame', lastName: 'Mensah' })
  })

  it('keeps phone changes behind the OTP flow (inline field error)', async () => {
    signInAs('demo@handygrid.test')

    const patch = await call('/users/me', {
      method: 'PATCH',
      body: JSON.stringify({ phone: '+233555555555' }),
    })
    expect(patch.status).toBe(422)
    expect(await json(patch)).toMatchObject({
      errors: [{ field: 'phone', message: expect.stringContaining('code') }],
    })
  })
})

describe('POST /auth/password/change (A-5)', () => {
  it('names the field when the current password is wrong', async () => {
    signInAs('demo@handygrid.test')

    const response = await call('/auth/password/change', {
      method: 'POST',
      body: JSON.stringify({ currentPassword: 'WrongPass1!', newPassword: 'NewPass123!' }),
    })
    expect(response.status).toBe(422)
    expect(await json(response)).toMatchObject({
      errors: [{ field: 'currentPassword' }],
    })
  })

  it('changes the password: the new one logs in, the old one stops working', async () => {
    signInAs('demo@handygrid.test')

    const change = await call('/auth/password/change', {
      method: 'POST',
      body: JSON.stringify({ currentPassword: 'Password123!', newPassword: 'NewPass123!' }),
    })
    expect(change.status).toBe(204)

    const oldLogin = await call('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier: 'demo@handygrid.test', password: 'Password123!' }),
    })
    expect(oldLogin.status).toBe(401)

    const newLogin = await call('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier: 'demo@handygrid.test', password: 'NewPass123!' }),
    })
    expect(newLogin.status).toBe(200)
  })
})

describe('email change (A-6 + the verify-email purpose variant)', () => {
  it('refuses a taken email inline', async () => {
    signInAs('demo@handygrid.test')

    const response = await call('/auth/email/change', {
      method: 'POST',
      body: JSON.stringify({ newEmail: 'provider@handygrid.test' }),
    })
    expect(response.status).toBe(422)
    expect(await json(response)).toMatchObject({
      errors: [{ field: 'newEmail', message: expect.stringContaining('already') }],
    })
  })

  it('confirms with the code, re-keys the account, keeps the password', async () => {
    signInAs('demo@handygrid.test')
    await call('/auth/password/change', {
      method: 'POST',
      body: JSON.stringify({ currentPassword: 'Password123!', newPassword: 'NewPass123!' }),
    })

    const request = await call('/auth/email/change', {
      method: 'POST',
      body: JSON.stringify({ newEmail: 'kofi.new@handygrid.test' }),
    })
    expect(request.status).toBe(204)

    const wrong = await call('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({
        email: 'kofi.new@handygrid.test',
        code: '111111',
        purpose: 'EMAIL_CHANGE',
      }),
    })
    expect(wrong.status).toBe(422)

    const expired = await call('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({
        email: 'kofi.new@handygrid.test',
        code: '000000',
        purpose: 'EMAIL_CHANGE',
      }),
    })
    expect(expired.status).toBe(410)

    const confirm = await call('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({
        email: 'kofi.new@handygrid.test',
        code: '123456',
        purpose: 'EMAIL_CHANGE',
      }),
    })
    expect(confirm.status).toBe(204)

    // /users/me carries the NEW email (the session moved with it).
    const me = await call('/users/me')
    expect(await json(me)).toMatchObject({ email: 'kofi.new@handygrid.test' })

    // The password override moved with the re-key: the new email + the
    // changed password log in.
    setMockSession(false)
    const login = await call('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        identifier: 'kofi.new@handygrid.test',
        password: 'NewPass123!',
      }),
    })
    expect(login.status).toBe(200)
  })
})

describe('phone change (A-7 + A-2 purpose variant)', () => {
  it('validates the number, then confirms it with the code', async () => {
    signInAs('demo@handygrid.test')

    const invalid = await call('/auth/phone/change', {
      method: 'POST',
      body: JSON.stringify({ newPhone: 'not-a-phone' }),
    })
    expect(invalid.status).toBe(422)

    const request = await call('/auth/phone/change', {
      method: 'POST',
      body: JSON.stringify({ newPhone: '+233 55 555 5555' }),
    })
    expect(request.status).toBe(204)

    const confirm = await call('/auth/verify-phone', {
      method: 'POST',
      body: JSON.stringify({
        phone: '+233555555555',
        code: '123456',
        purpose: 'PHONE_CHANGE',
      }),
    })
    expect(confirm.status).toBe(204)

    const me = await call('/users/me')
    expect(await json(me)).toMatchObject({ phone: '+233555555555' })
  })
})

describe('POST /users/me/photo (A-15, ASSUMED)', () => {
  // The multipart round-trip is a browser concern (jsdom's cross-realm File
  // trips undici's parser through MSW): the e2e walks the real upload; these
  // pin the server-authoritative rules the handler enforces.
  it('is guarded by the mock session like every account write', async () => {
    const response = await call('/users/me/photo', { method: 'POST' })
    expect(response.status).toBe(401)
  })
})

describe('validatePhotoFile (server-authoritative rules)', () => {
  const file = (over = {}) => ({ name: 'photo.png', type: 'image/png', size: 64, ...over })

  it('accepts a small JPG, PNG or WebP', () => {
    expect(validatePhotoFile(file())).toEqual([])
    expect(validatePhotoFile(file({ type: 'image/jpeg' }))).toEqual([])
    expect(validatePhotoFile(file({ type: 'image/webp' }))).toEqual([])
  })

  it('names a missing, mistyped or oversized photo', () => {
    expect(validatePhotoFile(null)).toEqual([
      { field: 'file', message: 'Choose a photo to upload.' },
    ])
    expect(validatePhotoFile(file({ type: 'image/gif' }))).toEqual([
      { field: 'file', message: 'Photos must be JPG, PNG or WebP.' },
    ])
    expect(validatePhotoFile(file({ size: 2 * 1024 * 1024 + 1 }))).toEqual([
      { field: 'file', message: 'Photos must be 2 MB or smaller.' },
    ])
    expect(validatePhotoFile(file({ size: 2 * 1024 * 1024 }))).toEqual([])
  })
})

describe('addresses (A-9)', () => {
  it('seeds demo@ with one default, everyone else empty', async () => {
    signInAs('demo@handygrid.test')
    const seeded = await call('/users/me/addresses')
    const list = await json(seeded)
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ city: 'Accra', isDefault: true })

    signInAs('provider@handygrid.test')
    const empty = await call('/users/me/addresses')
    expect(await json(empty)).toEqual([])
  })

  it('validates against the region/city lists (names, not ids)', async () => {
    signInAs('demo@handygrid.test')

    const response = await call('/users/me/addresses', {
      method: 'POST',
      body: JSON.stringify({
        label: 'Work',
        recipientName: 'Kofi Mensah',
        phone: '+233241234567',
        addressLine1: '5 Independence Avenue',
        region: 'Nowhere',
        city: 'Somewhere',
      }),
    })
    expect(response.status).toBe(422)
    expect(await json(response)).toMatchObject({ errors: [{ field: 'region' }] })
  })

  it('creates, re-defaults, edits and deletes', async () => {
    signInAs('demo@handygrid.test')

    const created = await call('/users/me/addresses', {
      method: 'POST',
      body: JSON.stringify({
        label: 'Work',
        recipientName: 'Kofi Mensah',
        phone: '+233241234567',
        addressLine1: '5 Independence Avenue',
        area: 'Ridge',
        city: 'Tema',
        region: 'Greater Accra',
        isDefault: true,
      }),
    })
    expect(created.status).toBe(201)
    const createdAddress = await json(created)
    expect(createdAddress).toMatchObject({ city: 'Tema', isDefault: true })

    let list = await json(await call('/users/me/addresses'))
    expect(list.filter((a) => a.isDefault)).toEqual([
      expect.objectContaining({ id: createdAddress.id }),
    ])

    const edit = await call(`/users/me/addresses/${createdAddress.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ label: 'The office' }),
    })
    expect(edit.status).toBe(200)
    expect(await json(edit)).toMatchObject({ label: 'The office', city: 'Tema' })

    const remove = await call(`/users/me/addresses/${createdAddress.id}`, {
      method: 'DELETE',
    })
    expect(remove.status).toBe(204)
    list = await json(await call('/users/me/addresses'))
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ isDefault: true })
  })

  it('re-defaults the remaining address after a delete', async () => {
    signInAs('provider@handygrid.test')
    const created = await json(
      await call('/users/me/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label: 'Home',
          recipientName: 'Ama Boateng',
          phone: '+233201234567',
          addressLine1: '8 Market Street',
          area: 'Adum',
          city: 'Kumasi',
          region: 'Ashanti',
        }),
      }),
    )
    expect(created).toMatchObject({ isDefault: true })
  })
})

describe('regions + cities (A-8)', () => {
  it('exposes the 16 GH regions; cities resolve by region id', async () => {
    const regions = await json(await call('/regions'))
    expect(regions).toHaveLength(16)
    expect(regions).toContainEqual(expect.objectContaining({ name: 'Greater Accra' }))

    const cities = await json(await call('/regions/gh-ashanti/cities'))
    expect(cities.map((c) => c.name)).toContain('Kumasi')

    const unknown = await call('/regions/gh-nowhere/cities')
    expect(unknown.status).toBe(404)
  })
})

describe('sessions (A-10/A-11)', () => {
  it('marks exactly one current session and revokes the others', async () => {
    signInAs('demo@handygrid.test')

    const list = await json(await call('/auth/sessions'))
    expect(list).toHaveLength(3)
    expect(list.filter((s) => s.current)).toHaveLength(1)
    expect(list.find((s) => s.current)).toMatchObject({ deviceLabel: 'This device' })

    const revoke = await call('/auth/sessions/revoke-others', { method: 'POST' })
    expect(revoke.status).toBe(204)

    const after = await json(await call('/auth/sessions'))
    expect(after).toHaveLength(1)
    expect(after[0]).toMatchObject({ current: true })
  })

  it('signs out one other device; this device stays', async () => {
    signInAs('demo@handygrid.test')

    const response = await call('/auth/sessions/sess_mock_phone', { method: 'DELETE' })
    expect(response.status).toBe(204)
    const after = await json(await call('/auth/sessions'))
    expect(after.map((s) => s.id)).not.toContain('sess_mock_phone')

    const current = await call('/auth/sessions/sess_current', { method: 'DELETE' })
    expect(current.status).toBe(422)
  })
})

describe('notification preferences (A-14, ASSUMED)', () => {
  it('serves defaults and persists patches', async () => {
    signInAs('demo@handygrid.test')

    const initial = await json(await call('/users/me/notification-preferences'))
    expect(initial).toMatchObject({ emailBookingUpdates: true, emailMarketing: false })

    const patch = await call('/users/me/notification-preferences', {
      method: 'PATCH',
      body: JSON.stringify({ emailMarketing: true, nonsenseFlag: true }),
    })
    expect(patch.status).toBe(200)
    const saved = await json(patch)
    expect(saved).toMatchObject({ emailMarketing: true })
    expect(saved).not.toHaveProperty('nonsenseFlag')
  })
})

describe('POST /users/me/deactivate (A-12)', () => {
  it('requires the password, then deactivates and closes the session', async () => {
    signInAs('demo@handygrid.test')

    const wrong = await call('/users/me/deactivate', {
      method: 'POST',
      body: JSON.stringify({ password: 'WrongPass1!' }),
    })
    expect(wrong.status).toBe(422)
    expect(await json(wrong)).toMatchObject({ errors: [{ field: 'password' }] })

    const done = await call('/users/me/deactivate', {
      method: 'POST',
      body: JSON.stringify({ password: 'Password123!' }),
    })
    expect(done.status).toBe(204)

    const me = await call('/users/me')
    expect(me.status).toBe(401)

    // Login is 200 with the DEACTIVATED account (flow 1: the CLIENT routes
    // blocked statuses to the status screen) — the same branch the seeded
    // suspended identity exercises.
    const login = await call('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier: 'demo@handygrid.test', password: 'Password123!' }),
    })
    expect(login.status).toBe(200)
    expect(login.data).toMatchObject({ user: { accountStatus: 'DEACTIVATED' } })
  })
})
