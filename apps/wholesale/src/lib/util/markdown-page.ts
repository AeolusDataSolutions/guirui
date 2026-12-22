import {
  MARKDOWN_BYPASS_HEADER,
  estimateMarkdownTokens,
  htmlToMarkdown,
  isMarkdownEligiblePath,
} from "./markdown-negotiation.ts"

const CONTROL_CHARACTERS = /[\x00-\x1f\x7f]/

/** One leading slash, no backslashes and no control characters. */
const isSafeLocalRedirectPath = (value: string): boolean =>
  value.startsWith("/") &&
  !value.startsWith("//") &&
  !value.includes("\\") &&
  !CONTROL_CHARACTERS.test(value)

type MarkdownPageRequest = {
  /** Local path and query of the page to convert. */
  path: string
  /** Host header of the incoming request. */
  host: string | null
  /** Port this app listens on. */
  port: string
}

const BASE_HEADERS = { Vary: "Accept", "X-Content-Type-Options": "nosniff" }

const fixedResponse = (status: number, message: string): Response =>
  new Response(message, {
    status,
    headers: {
      ...BASE_HEADERS,
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  })

const notFound = () => fixedResponse(404, "Not Found")
const badGateway = () => fixedResponse(502, "Bad Gateway")

/** The loopback URL of an eligible local page, or null for anything else. */
function pageUrl(path: string, port: string): URL | null {
  if (!isSafeLocalRedirectPath(path)) {
    return null
  }

  const origin = new URL(
    `http://127.0.0.1:${/^\d{1,5}$/.test(port) ? port : "3000"}`
  ).origin
  const url = new URL(path, origin)
  const pathname = url.pathname.replace(/\/{2,}/g, "/")

  return url.origin === origin && isMarkdownEligiblePath(pathname) ? url : null
}

/** The path and query of a redirect that stays on this site, or null. */
function localLocation(
  location: string,
  from: URL,
  host: string | null
): string | null {
  try {
    const target = new URL(location, from)
    const ownHosts = [from.host, new URL(`http://localhost:${from.port}`).host]
    if (host) {
      ownHosts.push(new URL(`${target.protocol}//${host}`).host)
    }

    const path = `${target.pathname}${target.search}`

    return /^https?:$/.test(target.protocol) &&
      ownHosts.includes(target.host) &&
      isSafeLocalRedirectPath(path)
      ? path
      : null
  } catch {
    return null
  }
}

/**
 * The page to convert. After the internal rewrite the route still sees the URL
 * the visitor asked for, so that is the page; a direct call names it in `path`.
 */
export function requestedPagePath(
  url: Pick<URL, "pathname" | "search" | "searchParams">
): string {
  return url.pathname === "/api/markdown"
    ? url.searchParams.get("path") || "/"
    : `${url.pathname}${url.search}`
}

/** Fetches one of this app's own public pages and returns it as Markdown. */
export async function renderMarkdownPage({
  path,
  host,
  port,
}: MarkdownPageRequest): Promise<Response> {
  const url = pageUrl(path, port)
  if (!url) {
    return notFound()
  }

  const forwardHeaders = new Headers({
    Accept: "text/html,application/xhtml+xml",
    [MARKDOWN_BYPASS_HEADER]: "1",
  })
  if (host) {
    forwardHeaders.set("host", host)
  }

  try {
    const upstream = await fetch(url, {
      headers: forwardHeaders,
      redirect: "manual",
    })

    if (upstream.status >= 300 && upstream.status < 400) {
      // Not awaited: Next.js may hold a copy of the body, which delays it.
      void upstream.body?.cancel().catch(() => {})
      const location = upstream.headers.get("location")
      const local = location ? localLocation(location, url, host) : null

      return local
        ? new Response(null, {
            status: upstream.status,
            headers: {
              ...BASE_HEADERS,
              Location: local,
              "Cache-Control": "no-store",
            },
          })
        : badGateway()
    }

    const contentType = upstream.headers.get("content-type") || ""
    if (!upstream.ok || !contentType.includes("text/html")) {
      // Not awaited: Next.js may hold a copy of the body, which delays it.
      void upstream.body?.cancel().catch(() => {})

      return upstream.ok
        ? notFound()
        : fixedResponse(upstream.status, "Page unavailable")
    }

    const markdown = htmlToMarkdown(await upstream.text())

    return new Response(markdown, {
      status: 200,
      headers: {
        ...BASE_HEADERS,
        "Content-Type": "text/markdown; charset=utf-8",
        "x-markdown-tokens": String(estimateMarkdownTokens(markdown)),
        "Cache-Control":
          upstream.headers.get("cache-control") ||
          "public, max-age=0, must-revalidate",
      },
    })
  } catch {
    return badGateway()
  }
}
