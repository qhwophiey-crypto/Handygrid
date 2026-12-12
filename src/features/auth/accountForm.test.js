import { describe, expect, it } from 'vitest'
import { emptyAccountForm, toRegisterPayload, validateAccountForm } from './accountForm'

// Seam: the shared account step — validation copy per field (inline + error
// summary list with stable target ids) and the B-1 payload (E.164 phone,
// consent stamp).

const valid = () => ({
  ...emptyAccountForm(),
  firstName: 'Kofi',
  lastName: 'Mensah',
  email: 'kofi@example.com',
  phone: '024 123 4567',
  password: 'serene-kente-gold-9',
  confirmPassword: 'serene-kente-gold-9',
  consent: true,
})

describe('validateAccountForm', () => {
  it('passes a complete form with no errors', () => {
    const { fieldErrors, list } = validateAccountForm(valid())
    expect(fieldErrors).toEqual({})
    expect(list).toEqual([])
  })

  it('requires every field with plain copy', () => {
    const { fieldErrors, list } = validateAccountForm(emptyAccountForm())
    expect(fieldErrors.firstName).toBe('Enter your first name.')
    expect(fieldErrors.lastName).toBe('Enter your last name.')
    expect(fieldErrors.email).toBe('Enter a valid email address.')
    expect(fieldErrors.phone).toBe(
      'Enter a valid Ghana phone number, e.g. 024 123 4567.',
    )
    expect(fieldErrors.password).toBe('Choose a password.')
    expect(fieldErrors.confirmPassword).toBe('Both passwords must match.')
    expect(fieldErrors.consent).toBe('Accept the terms to continue.')
    expect(list).toHaveLength(7)
  })

  it('flags names over 60 characters', () => {
    const form = valid()
    form.firstName = 'a'.repeat(61)
    const { fieldErrors } = validateAccountForm(form)
    expect(fieldErrors.firstName).toBe('First name is up to 60 characters.')
  })

  it('rejects a UK number — Ghana only (grill Q22)', () => {
    const form = valid()
    form.phone = '+44 7400 123456'
    const { fieldErrors } = validateAccountForm(form)
    expect(fieldErrors.phone).toBeDefined()
  })

  it('rejects a weak password and a mismatched confirmation', () => {
    const form = valid()
    form.password = 'password'
    form.confirmPassword = 'different'
    const { fieldErrors } = validateAccountForm(form)
    expect(fieldErrors.password).toMatch(/stronger password/)
    expect(fieldErrors.confirmPassword).toBe('Both passwords must match.')
  })

  it('carries stable summary ids built from the id prefix', () => {
    const { list } = validateAccountForm(emptyAccountForm(), 'reg-pro')
    expect(list.every((item) => item.targetId.startsWith('reg-pro-'))).toBe(true)
  })
})

describe('toRegisterPayload', () => {
  it('builds the B-1 payload: trimmed names, lower-cased email, E.164 phone, consent stamp', () => {
    const form = valid()
    form.firstName = '  Kofi  '
    form.email = 'KOFI@Example.COM'
    const payload = toRegisterPayload(form)

    expect(payload.firstName).toBe('Kofi')
    expect(payload.lastName).toBe('Mensah')
    expect(payload.email).toBe('kofi@example.com')
    expect(payload.phone).toBe('+233241234567')
    expect(payload.password).toBe('serene-kente-gold-9')
    expect(payload.consentAcceptedAt).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
    )
  })
})
