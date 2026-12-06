import { isStaging } from "@lib/brand"
import { buildRobotsTxt } from "@lib/util/robots"
import { getCanonicalBase } from "@lib/util/seo"

export const dynamic = "force-dynamic"

export async function GET(): Promise<Response> {
  const body = buildRobotsTxt({
    isStaging,
    canonicalBase: getCanonicalBase(),
  })

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  })
}
