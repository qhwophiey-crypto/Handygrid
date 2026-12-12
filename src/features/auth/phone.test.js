import { describe, expect, it } from 'vitest'
import { formatPhoneInput, isValidGhPhone, normaliseGhPhone } from './phone'

// Seam: Ghana-only phone handling on the libphonenumber-js core build with
// the generated GH-only metadata. These assertions ALSO pin the trimmed
// metadata: if an upgrade changes the schema, these fail before any screen
// misbehaves (ADR-014).

describe('normaliseGhPhone', () => {
  it('normalises local 0-phone to E.164', () => {
    expect(normaliseGhPhone('0241234567')).toBe('+233241234567')
  })

  it('normalises spaced and punctuated local forms', () => {
    expect(normaliseGhPhone('024 123 4567')).toBe('+233241234567')
    expect(normaliseGhPhone('(024) 123-4567')).toBe('+233241234567')
  })

  it('accepts the international form with and without spaces', () => {
    expect(normaliseGhPhone('+233241234567')).toBe('+233241234567')
    expect(normaliseGhPhone('+233 24 123 4567')).toBe('+233241234567')
    expect(normaliseGhPhone('233241234567')).toBe('+233241234567')
  })

  it('rejects too-short, too-long and non-GH numbers', () => {
    expect(normaliseGhPhone('0244')).toBeNull()
    expect(normaliseGhPhone('024123456789')).toBeNull()
    expect(normaliseGhPhone('+447400123456')).toBeNull()
    expect(normaliseGhPhone('(415) 555-0100')).toBeNull()
    expect(normaliseGhPhone('not a phone')).toBeNull()
    expect(normaliseGhPhone('')).toBeNull()
  })

  it('isValidGhPhone mirrors the normaliser', () => {
    expect(isValidGhPhone('0201234567')).toBe(true)
    expect(isValidGhPhone('0244')).toBe(false)
  })
})

describe('formatPhoneInput', () => {
  it('formats as the user types into the national format', () => {
    expect(formatPhoneInput('0241234567')).toBe('024 123 4567')
    expect(formatPhoneInput('024')).toBe('024')
  })

  it('drops stray letters as you type', () => {
    // AsYouType's design: only phone-meaningful characters survive, so the
    // field never shows them; validity is still checked on submit.
    expect(formatPhoneInput('hello')).toBe('')
    expect(formatPhoneInput('024')).toBe('024')
  })
})
