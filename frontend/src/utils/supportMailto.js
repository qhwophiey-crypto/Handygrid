/**
 * Builds a prefilled support email URL for the Contact page. The form never
 * sends data itself; the visitor reviews and sends the draft in their email app.
 */
export function buildSupportMailto({ supportEmail, name, email, topic, message }) {
  const cleanName = String(name ?? '').trim()
  const cleanEmail = String(email ?? '').trim()
  const cleanTopic = String(topic ?? '').trim()
  const cleanMessage = String(message ?? '').trim()
  const subject = `HandyGrid support: ${cleanTopic}`
  const body = [
    `Name: ${cleanName}`,
    `Email: ${cleanEmail}`,
    `Topic: ${cleanTopic}`,
    '',
    cleanMessage,
  ].join('\n')

  return `mailto:${supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

/** Opens the visitor's default email app using the generated mailto URL. */
export function openMailto(href) {
  window.location.href = href
}
