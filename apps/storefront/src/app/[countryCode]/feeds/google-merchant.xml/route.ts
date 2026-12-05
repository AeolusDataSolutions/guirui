import { loadMerchantFeedProducts } from "@lib/data/merchant-feed"
import {
  buildMerchantFeedItems,
  parseFeedScope,
  renderMerchantFeedXml,
} from "@lib/util/google-merchant-feed"
import { getCanonicalBase } from "@lib/util/seo"
import { NextRequest, NextResponse } from "next/server"

export const revalidate = 900

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ countryCode: string }> }
) {
  const { countryCode } = await context.params
  const scope = parseFeedScope(request.nextUrl.searchParams.get("scope"))

  const data = await loadMerchantFeedProducts(countryCode)
  if (!data) {
    return new NextResponse("Not Found", { status: 404 })
  }

  const baseUrl = getCanonicalBase()
  const items = buildMerchantFeedItems({
    products: data.products,
    countryCode: data.countryCode,
    baseUrl,
    scope,
  })
  const xml = renderMerchantFeedXml({
    items,
    countryCode: data.countryCode,
    baseUrl,
    scope,
  })

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600",
      "X-Robots-Tag": "noindex",
    },
  })
}
