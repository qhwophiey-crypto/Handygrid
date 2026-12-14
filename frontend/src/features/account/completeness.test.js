import { describe, expect, it } from 'vitest'
import { profileCompleteness, isProfileComplete } from './completeness'

// Seam: ONE source for the wizard, the account home and the customer-home
// nudge — if these step rules drift, one of the three lies.

const user = (over = {}) => ({
  firstName: 'Kofi',
  lastName: 'Mensah',
  email: 'demo@handygrid.test',
  phone: '+233241234567',
  phoneVerifiedAt: null,
  profileImageUrl: null,
  ...over,
})

const addresses = (over = []) => over

describe('profileCompleteness', () => {
  it('counts photo, details, verified phone and default address', () => {
    const result = profileCompleteness(user(), addresses())
    expect(result.total).toBe(4)
    expect(result.done).toBe(1) // details only
    expect(result.steps.map((s) => s.id)).toEqual([
      'photo',
      'details',
      'phone',
      'address',
    ])
  })

  it('marks each step done by its own signal', () => {
    const result = profileCompleteness(
      user({ profileImageUrl: 'https://cdn/x.jpg', phoneVerifiedAt: '2026-11-01' }),
      addresses([{ id: 'a1', isDefault: true }]),
    )
    expect(result.done).toBe(4)
    expect(result.ratio).toBe(1)
  })

  it('an unverified phone is not a done phone (the flow says confirmed)', () => {
    const result = profileCompleteness(
      user({ phoneVerifiedAt: null }),
      addresses([{ isDefault: true }]),
    )
    expect(result.steps.find((s) => s.id === 'phone').done).toBe(false)
  })

  it('a non-default address does not satisfy the address step', () => {
    const result = profileCompleteness(user(), addresses([{ isDefault: false }]))
    expect(result.steps.find((s) => s.id === 'address').done).toBe(false)
  })

  it('isProfileComplete agrees with ratio 1', () => {
    expect(isProfileComplete(user(), [])).toBe(false)
    expect(
      isProfileComplete(
        user({ profileImageUrl: 'x', phoneVerifiedAt: 'y' }),
        [{ isDefault: true }],
      ),
    ).toBe(true)
  })
})
