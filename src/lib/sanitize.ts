import DOMPurify from 'dompurify'

// Sanitizes admin-supplied HTML (product descriptions, policy pages) before
// it is rendered via dangerouslySetInnerHTML. Strips scripts, event handlers,
// and other active content while preserving safe formatting markup.
export function sanitizeHtml(html: string): string {
  if (!html) return ''
  return DOMPurify.sanitize(html, { USE_PROFILES: { html: true } })
}
