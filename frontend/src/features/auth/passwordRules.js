/**
 * Password rules for the live checklist (ui-spec §4): length 8–64, not a
 * common password, and deliberately NO composition theatre (no forced
 * upper/symbol rules — the ui-spec bans them). The checklist is a heuristic
 * aid; the server remains the authority on acceptance.
 */

export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 64

/**
 * A small, embedded common-password list — the frequent offenders a Ghana-
 * focused grid would see (plus the classics). Server-side checks carry the
 * real list; this is the live UX nudge.
 */
const COMMON_PASSWORDS = new Set([
  'password',
  'password1',
  'password123',
  '12345678',
  '123456789',
  '1234567890',
  'qwerty123',
  'qwertyuiop',
  'letmein123',
  'welcome123',
  'admin1234',
  'iloveyou1',
  'ghana1234',
  'accra2024',
  'handygrid123',
])

/**
 * @typedef {object} PasswordRule
 * @property {string} id Stable id (tests + aria wiring).
 * @property {string} label Plain-language checklist label.
 * @property {(password: string) => boolean} met
 */

/** @type {PasswordRule[]} */
export const PASSWORD_RULES = Object.freeze([
  {
    id: 'length',
    label: `Use ${PASSWORD_MIN} to ${PASSWORD_MAX} characters`,
    met: (p) => p.length >= PASSWORD_MIN && p.length <= PASSWORD_MAX,
  },
  {
    id: 'uncommon',
    label: 'Avoid common or guessed passwords',
    met: (p) => p.length > 0 && !COMMON_PASSWORDS.has(p.toLowerCase()),
  },
])

/**
 * Evaluate every rule for the live checklist.
 * @param {string} password
 * @returns {{ id: string, label: string, met: boolean }[]}
 */
export function evaluatePassword(password) {
  return PASSWORD_RULES.map((rule) => ({
    id: rule.id,
    label: rule.label,
    met: rule.met(String(password ?? '')),
  }))
}

/**
 * @param {string} password
 * @returns {boolean} True when every rule is met.
 */
export function isPasswordAcceptable(password) {
  return evaluatePassword(password).every((rule) => rule.met)
}
