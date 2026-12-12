import { describe, expect, it } from 'vitest'
import { blankAddress, validateAddressDraft } from './addressForm'

// Seam: the client mirrors the server's A-9 rules as inline hints; the
// server stays authoritative (its own field errors still map inline).

const REGIONS = [
  { id: 'gh-ashanti', name: 'Ashanti' },
  { id: 'gh-greater-accra', name: 'Greater Accra' },
]
const CITIES = [
  { id: 'gh-ashanti-1', name: 'Kumasi' },
  { id: 'gh-greater-accra-1', name: 'Accra' },
  { id: 'gh-greater-accra-2', name: 'Tema' },
]

const VALID = {
  label: 'Home',
  recipientName: 'Kofi Mensah',
  phone: '+233241234567',
  addressLine1: '12 Palm Street',
  area: 'Osu',
  city: 'Accra',
  region: 'Greater Accra',
  postalCode: '',
  isDefault: false,
}

describe('blankAddress', () => {
  it('seeds from an existing address, else blank', () => {
    expect(blankAddress()).toEqual({
      label: '',
      recipientName: '',
      phone: '',
      addressLine1: '',
      addressLine2: '',
      area: '',
      city: '',
      region: '',
      postalCode: '',
      isDefault: false,
    })
    expect(blankAddress({ label: 'Work', city: 'Tema' })).toMatchObject({
      label: 'Work',
      city: 'Tema',
    })
  })
})

describe('validateAddressDraft', () => {
  it('accepts a complete draft against the server lists', () => {
    expect(validateAddressDraft(VALID, REGIONS, CITIES)).toEqual({})
  })

  it('names every missing required field', () => {
    const errors = validateAddressDraft(blankAddress(), REGIONS, CITIES)
    expect(Object.keys(errors)).toEqual([
      'label',
      'recipientName',
      'phone',
      'addressLine1',
      'region',
      'city',
    ])
  })

  it('rejects regions and cities outside the API lists', () => {
    const outside = validateAddressDraft(
      { ...VALID, region: 'Volta' },
      REGIONS,
      CITIES,
    )
    expect(outside.region).toMatch(/from the list/)
    // (A city outside the region's own list can't be picked through the UI —
    // the city select reloads and resets on region change; this pins the
    // last line of defence for a crafted request.)
    const wrongCity = validateAddressDraft(
      { ...VALID, city: 'Nowhere' },
      REGIONS,
      CITIES,
    )
    expect(wrongCity.city).toMatch(/from the list/)
  })

  it('rejects non-Ghana phone formats', () => {
    const errors = validateAddressDraft(
      { ...VALID, phone: '020 000' },
      REGIONS,
      CITIES,
    )
    expect(errors.phone).toMatch(/Ghana number/)
  })
})
