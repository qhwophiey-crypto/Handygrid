import { describe, expect, it } from 'vitest'
import { buildSupportMailto } from './supportMailto'

describe('buildSupportMailto', () => {
  it('builds an encoded support mailto with trimmed values', () => {
    const href = buildSupportMailto({
      supportEmail: 'support@handygrid.com',
      name: '  Ama Mensah ',
      email: ' ama@example.com ',
      topic: 'Booking help',
      message: ' My tap is leaking.\nPlease help. ',
    })

    expect(href.startsWith('mailto:support@handygrid.com?subject=')).toBe(true)
    const url = new URL(href)
    expect(url.searchParams.get('subject')).toBe('HandyGrid support: Booking help')
    expect(url.searchParams.get('body')).toBe(
      'Name: Ama Mensah\nEmail: ama@example.com\nTopic: Booking help\n\nMy tap is leaking.\nPlease help.',
    )
  })

  it('round-trips special characters in topic and message', () => {
    const href = buildSupportMailto({
      supportEmail: 'support@handygrid.com',
      name: 'Kojo & Ama',
      email: 'kojo+ama@example.com',
      topic: 'Account & payments',
      message: 'Question? A+B=C & more.',
    })

    const url = new URL(href)
    expect(url.searchParams.get('subject')).toBe('HandyGrid support: Account & payments')
    expect(url.searchParams.get('body')).toBe(
      'Name: Kojo & Ama\nEmail: kojo+ama@example.com\nTopic: Account & payments\n\nQuestion? A+B=C & more.',
    )
  })
})
