import { NextResponse } from "next/server"

import { isStaging } from "@lib/brand"
import { listSitemapProducts } from "@lib/data/sitemap-entries"
import { JOURNAL_ARTICLES } from "@lib/journal/articles"
import { methodPath, PREP_METHOD_ORDER } from "@lib/preparation"
import { canonicalUrl } from "@lib/util/seo"
import { wholesaleUrl } from "@lib/wholesale-url"

export const revalidate = 3600

const COUNTRY = "us"

const titleFromHandle = (handle: string): string =>
  handle
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ")

const link = (label: string, path: string): string =>
  `- [${label}](${canonicalUrl(path, COUNTRY)})`

/**
 * llms.txt — a plain-text index for LLM and agent crawlers.
 * Refills are variants of a tea, so each tea has exactly one product page.
 */
export async function GET(): Promise<Response> {
  if (isStaging) {
    return new NextResponse("Not Found", { status: 404 })
  }

  const products = await listSitemapProducts().catch(() => [])
  const productLines = products.length
    ? products.map(({ handle }) => link(titleFromHandle(handle), `/products/${handle}`))
    : []

  const guideLines = [
    link("Brew guide", "/brew"),
    link("Brew tools", "/brew/tools"),
    ...PREP_METHOD_ORDER.map((method) =>
      link(titleFromHandle(method), methodPath(method))
    ),
    link("Glossary", "/glossary"),
  ]

  const journalLines = JOURNAL_ARTICLES.map((article) =>
    link(article.title, `/journal/${article.slug}`)
  )

  const companyLines = [
    link("Origin", "/origin"),
    link("Frequently asked questions", "/faq"),
    link("Contact", "/contact"),
    link("Partners", "/partners"),
    link("Ambassadors", "/ambassadors"),
    link("Privacy policy", "/policies/privacy"),
    link("Returns policy", "/policies/returns"),
    link("Shipping policy", "/policies/shipping"),
    link("Terms of service", "/policies/terms"),
  ]

  const body = [
    "# Guirui Matcha",
    "",
    "> Single-origin matcha and hojicha grown in Guizhou, China, sold in the United States and Canada. Product pages list every format, including the 30 g refill, as variants of one tea.",
    "",
    `- [Wholesale](${wholesaleUrl("/", COUNTRY)})`,
    "",
    "## Products",
    "",
    ...productLines,
    "",
    "## Guides",
    "",
    ...guideLines,
    "",
    "## Journal",
    "",
    ...journalLines,
    "",
    "## Company",
    "",
    ...companyLines,
    "",
  ].join("\n")

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  })
}
