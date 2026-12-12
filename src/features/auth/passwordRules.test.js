import { describe, expect, it } from 'vitest'
import {
  PASSWORD_MAX,
  PASSWORD_MIN,
  evaluatePassword,
  isPasswordAcceptable,
} from './passwordRules'

// Seam: the live password checklist rules (ui-spec §4: length 8–64,
// not a common password, NO composition theatre — no forced uppercase/symbol
// rules anywhere).

describe('evaluatePassword', () => {
  it('meets every rule for a strong password', () => {
    const rules = evaluatePassword('serene-kente-gold-9')
    expect(rules.map((r) => r.id)).toEqual(['length', 'uncommon'])
    expect(rules.every((r) => r.met)).toBe(true)
  })

  it('flags length below the minimum and above the maximum', () => {
    expect(evaluatePassword('short1!').find((r) => r.id === 'length').met).toBe(false)
    expect(
      evaluatePassword('a'.repeat(PASSWORD_MIN)).find((r) => r.id === 'length').met,
    ).toBe(true)
    expect(
      evaluatePassword('a'.repeat(PASSWORD_MAX + 1)).find((r) => r.id === 'length').met,
    ).toBe(false)
  })

  it('flags common passwords case-insensitively', () => {
    expect(evaluatePassword('Password123').find((r) => r.id === 'uncommon').met).toBe(
      false,
    )
    expect(evaluatePassword('password').find((r) => r.id === 'uncommon').met).toBe(
      false,
    )
    expect(evaluatePassword('Accra2024').find((r) => r.id === 'uncommon').met).toBe(false)
  })

  it('never enforces composition theatre (letters-only can pass)', () => {
    expect(isPasswordAcceptable('kenteclimber')).toBe(true)
  })
})

describe('isPasswordAcceptable', () => {
  it('is true only when every rule is met', () => {
    expect(isPasswordAcceptable('serene-kente-gold-9')).toBe(true)
    expect(isPasswordAcceptable('password')).toBe(false)
    expect(isPasswordAcceptable('')).toBe(false)
  })
})
