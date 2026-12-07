const escapeHtml = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")

type EmailLinkProps = {
  email: string
  label?: string
  className?: string
  subject?: string
}

/**
 * Renders a mailto anchor wrapped in Cloudflare Scrape Shield opt-out comments
 * so Email Address Obfuscation does not rewrite it to /cdn-cgi/l/email-protection.
 */
export function EmailLink({
  email,
  label,
  className,
  subject,
}: EmailLinkProps) {
  const href = subject
    ? `mailto:${email}?subject=${encodeURIComponent(subject)}`
    : `mailto:${email}`
  const classAttr = className ? ` class="${escapeHtml(className)}"` : ""
  const text = escapeHtml(label ?? email)

  return (
    <span
      className="contents"
      dangerouslySetInnerHTML={{
        __html: `<!--email_off--><a href="${escapeHtml(href)}"${classAttr}>${text}</a><!--/email_off-->`,
      }}
    />
  )
}

/**
 * Wraps plain-text strings containing email addresses in Cloudflare Scrape Shield
 * opt-out comments so public pages do not emit /cdn-cgi/l/email-protection links.
 */
export function EmailOffText({ text }: { text: string }) {
  if (!text.includes("@")) {
    return <>{text}</>
  }

  return (
    <span
      className="contents"
      dangerouslySetInnerHTML={{
        __html: `<!--email_off-->${escapeHtml(text)}<!--/email_off-->`,
      }}
    />
  )
}
