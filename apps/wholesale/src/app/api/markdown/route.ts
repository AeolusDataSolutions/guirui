import { NextRequest } from "next/server"
import {
  MARKDOWN_BYPASS_HEADER,
  estimateMarkdownTokens,
  htmlToMarkdown,
  isMarkdownEligiblePath,
} from "@/lib/util/markdown-negotiation"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest): Promise<Response> {
  const targetPath = request.nextUrl.searchParams.get("path") || "/"
  const pathOnly = targetPath.split("?")[0] ?? "/"

  if (
    !targetPath.startsWith("/") ||
    targetPath.startsWith("//") ||
    !isMarkdownEligiblePath(pathOnly)
  ) {
    return new Response("Not Found", { status: 404 })
  }

  const port = process.env.PORT || request.nextUrl.port || "3000"
  const loopbackUrl = new URL(targetPath, `http://127.0.0.1:${port}`)

  const forwardHeaders = new Headers({
    Accept: "text/html,application/xhtml+xml",
    [MARKDOWN_BYPASS_HEADER]: "1",
  })

  const host = request.headers.get("host")
  if (host) {
    forwardHeaders.set("host", host)
  }
  const cookie = request.headers.get("cookie")
  if (cookie) {
    forwardHeaders.set("cookie", cookie)
  }

  const upstream = await fetch(loopbackUrl, {
    headers: forwardHeaders,
    redirect: "follow",
  })

  const contentType = upstream.headers.get("content-type") || ""
  if (!upstream.ok || !contentType.includes("text/html")) {
    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: {
        "Content-Type": contentType || "text/plain; charset=utf-8",
        Vary: "Accept",
      },
    })
  }

  const markdown = htmlToMarkdown(await upstream.text())
  const tokens = estimateMarkdownTokens(markdown)

  return new Response(markdown, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      Vary: "Accept",
      "x-markdown-tokens": String(tokens),
      "Cache-Control":
        upstream.headers.get("cache-control") ||
        "public, max-age=0, must-revalidate",
    },
  })
}
