export const MARKDOWN_BYPASS_HEADER = "x-markdown-bypass"

const EXCLUDED_PREFIXES = ["/api", "/ingest", "/_next"]

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  mdash: "—",
  ndash: "–",
  hellip: "...",
  lsquo: "'",
  rsquo: "'",
  ldquo: '"',
  rdquo: '"',
  copy: "©",
  reg: "®",
  trade: "™",
}

function parseAcceptQuality(
  acceptHeader: string,
  targetMime: string
): number | null {
  let best: number | null = null

  for (const rawPart of acceptHeader.split(",")) {
    const [rawType, ...params] = rawPart.trim().toLowerCase().split(";")
    if (rawType?.trim() !== targetMime) {
      continue
    }

    let q = 1
    for (const param of params) {
      const [key, val] = param.trim().split("=")
      if (key === "q" && val !== undefined) {
        const parsed = Number.parseFloat(val)
        if (!Number.isNaN(parsed)) {
          q = Math.max(0, Math.min(1, parsed))
        }
      }
    }

    if (best === null || q > best) {
      best = q
    }
  }

  return best
}

/**
 * Returns true when the request explicitly prefers text/markdown over HTML
 * and is not an internal loopback fetch.
 */
export function wantsMarkdown(
  acceptHeader: string | null | undefined,
  bypassHeader?: string | null
): boolean {
  if (bypassHeader === "1") {
    return false
  }
  if (!acceptHeader) {
    return false
  }

  const markdownQ = parseAcceptQuality(acceptHeader, "text/markdown")
  if (markdownQ === null || markdownQ <= 0) {
    return false
  }

  const htmlQ = Math.max(
    parseAcceptQuality(acceptHeader, "text/html") ?? 0,
    parseAcceptQuality(acceptHeader, "application/xhtml+xml") ?? 0
  )

  return markdownQ >= htmlQ
}

/**
 * Returns true when a pathname represents an HTML page eligible for Markdown conversion.
 */
export function isMarkdownEligiblePath(pathname: string): boolean {
  if (!pathname.startsWith("/")) {
    return false
  }
  if (pathname.includes(".")) {
    return false
  }
  if (pathname.includes("/feeds/")) {
    return false
  }
  return !EXCLUDED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}

/**
 * Estimates token count (~4 characters per token) for the x-markdown-tokens header.
 */
export function estimateMarkdownTokens(markdown: string): number {
  const trimmed = markdown.trim()
  if (!trimmed) {
    return 0
  }
  return Math.max(1, Math.ceil(trimmed.length / 4))
}

/**
 * Appends `Accept` to the `Vary` header if not already present.
 */
export function appendVaryAccept(headers: Headers): void {
  const existing = headers.get("vary")
  if (!existing) {
    headers.set("Vary", "Accept")
    return
  }

  const parts = existing
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)

  if (!parts.some((part) => part.toLowerCase() === "accept")) {
    parts.push("Accept")
    headers.set("Vary", parts.join(", "))
  }
}

function decodeEntities(text: string): string {
  return text.replace(
    /&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g,
    (match, entity: string) => {
      if (entity.startsWith("#x") || entity.startsWith("#X")) {
        const code = Number.parseInt(entity.slice(2), 16)
        return Number.isNaN(code) ? match : String.fromCodePoint(code)
      }
      if (entity.startsWith("#")) {
        const code = Number.parseInt(entity.slice(1), 10)
        return Number.isNaN(code) ? match : String.fromCodePoint(code)
      }
      return NAMED_ENTITIES[entity] ?? match
    }
  )
}

function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim()
}

/**
 * Converts an HTML document into clean, agent-readable Markdown.
 */
export function htmlToMarkdown(html: string): string {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  const title = titleMatch ? stripTags(titleMatch[1]) : ""

  const mainMatch =
    html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) ??
    html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i) ??
    html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)

  let content = mainMatch ? mainMatch[1] : html

  content = content
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(
      /<(script|style|noscript|svg|template|nav|header|footer)\b[^>]*>[\s\S]*?<\/\1>/gi,
      ""
    )

  content = content.replace(
    /<pre\b[^>]*>([\s\S]*?)<\/pre>/gi,
    (_m, inner: string) => `\n\n\`\`\`\n${stripTags(inner)}\n\`\`\`\n\n`
  )

  content = content.replace(
    /<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi,
    (_m, level: string, inner: string) => {
      const text = stripTags(inner)
      return text ? `\n\n${"#".repeat(Number(level))} ${text}\n\n` : ""
    }
  )

  content = content.replace(
    /<a\b[^>]*href=(["'])([^"']*)\1[^>]*>([\s\S]*?)<\/a>/gi,
    (_m, _q: string, href: string, inner: string) => {
      const text = stripTags(inner)
      if (!text) {
        return ""
      }
      if (!href || href.startsWith("javascript:")) {
        return text
      }
      return `[${text}](${decodeEntities(href)})`
    }
  )

  content = content
    .replace(
      /<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi,
      (_m, _t: string, inner: string) => {
        const text = stripTags(inner)
        return text ? `**${text}**` : ""
      }
    )
    .replace(
      /<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi,
      (_m, _t: string, inner: string) => {
        const text = stripTags(inner)
        return text ? `*${text}*` : ""
      }
    )
    .replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, (_m, inner: string) => {
      const text = stripTags(inner)
      return text ? `\`${text}\`` : ""
    })

  content = content
    .replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_m, inner: string) => {
      const text = stripTags(inner)
      return text ? `\n- ${text}` : ""
    })
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|section|article|blockquote|tr|ul|ol|table)>/gi, "\n\n")
    .replace(/<t[dh]\b[^>]*>/gi, " | ")

  content = decodeEntities(content.replace(/<[^>]+>/g, ""))
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()

  if (title && !content.startsWith("# ")) {
    return `# ${title}\n\n${content}`.trim()
  }

  return content
}
