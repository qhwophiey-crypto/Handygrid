/**
 * Owner: Member 2 (Design System) & Member 3/6 (Forms & Auth UI)
 * Purpose: Small client-side validation helpers shared by prototype forms.
 * Client-side checks improve usability only; the backend must re-validate everything.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(value) {
  return EMAIL_PATTERN.test(String(value).trim());
}

export function validateRequired(value, label) {
  return String(value ?? '').trim() ? '' : `Enter your ${label}.`;
}

export function validateEmail(value) {
  if (!String(value).trim()) return 'Enter your email address.';
  if (!isValidEmail(value)) return 'Enter a valid email address, like name@example.com.';
  return '';
}

export const PASSWORD_RULES = [
  { id: 'length', label: 'At least 8 characters', test: (v) => v.length >= 8 },
  { id: 'letter', label: 'At least one letter', test: (v) => /[A-Za-z]/.test(v) },
  { id: 'number', label: 'At least one number', test: (v) => /\d/.test(v) },
];

export function validateNewPassword(value) {
  if (!value) return 'Create a password.';
  const failed = PASSWORD_RULES.filter((rule) => !rule.test(value));
  return failed.length ? `Your password needs: ${failed.map((r) => r.label.toLowerCase()).join(', ')}.` : '';
}

/** Returns true when the errors object has no messages. */
export function hasNoErrors(errors) {
  return Object.values(errors).every((message) => !message);
}

/** Moves keyboard focus to the first field with an error. */
export function focusFirstError(errors, fieldOrder) {
  const first = fieldOrder.find((name) => errors[name]);
  if (first) {
    const el = document.getElementById(first);
    if (el) el.focus();
  }
}
