import { NextRequest } from "next/server"
import { renderMarkdownPage, requestedPagePath } from "@/lib/util/markdown-page"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest): Promise<Response> {
  return renderMarkdownPage({
    path: requestedPagePath(request.nextUrl),
    host: request.headers.get("host"),
    port: process.env.PORT || request.nextUrl.port || "3000",
  })
}
