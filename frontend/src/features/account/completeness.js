/**
 * Profile completeness (flow 7: the wizard is "skippable for customers with
 * a completeness indicator"). One pure source so the wizard, the account
 * home and the customer home nudge can never disagree.
 *
 * @typedef {import('../../services/authService').AuthUser} AuthUser
 * @typedef {{ isDefault: boolean }} CompleteAddress
 *
 * @typedef {object} CompletenessStep
 * @property {'photo' | 'details' | 'phone' | 'address'} id
 * @property {string} label
 * @property {boolean} done
 */

/**
 * @param {AuthUser | null | undefined} user
 * @param {CompleteAddress[]} [addresses]
 * @returns {{ steps: CompletenessStep[], done: number, total: number, ratio: number }}
 */
export function profileCompleteness(user, addresses = []) {
  const steps = [
    {
      id: 'photo',
      label: 'Add a profile photo',
      done: Boolean(user?.profileImageUrl),
    },
    {
      id: 'details',
      label: 'Your name and email',
      done: Boolean(user?.firstName && user?.lastName && user?.email),
    },
    {
      id: 'phone',
      label: 'Phone number',
      done: Boolean(user?.phone && user?.phoneVerifiedAt),
    },
    {
      id: 'address',
      label: 'A default address',
      done: addresses.some((a) => a.isDefault),
    },
  ]
  const done = steps.filter((s) => s.done).length
  return { steps, done, total: steps.length, ratio: done / steps.length }
}

/** True when every step is done — the nudge and the wizard both go quiet. */
export function isProfileComplete(user, addresses = []) {
  return profileCompleteness(user, addresses).ratio === 1
}
