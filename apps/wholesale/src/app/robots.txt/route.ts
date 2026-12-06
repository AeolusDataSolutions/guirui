import { buildRobotsTxt } from "@/lib/util/robots"
import { getSiteOrigin } from "@/lib/util/site"

export const dynamic = "force-dynamic"

export async function GET(): Promise<Response> {
  const isStaging = process.env.NEXT_PUBLIC_DEPLOY_ENV === "staging"
  const origin = await getSiteOrigin()
  const body = buildRobotsTxt({ isStaging, origin })

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  })
}
