#!/usr/bin/env node
/**
 * End-to-end smoke test for a running Guirui stack. No dependencies.
 *
 * Env:
 *   BACKEND_URL                Medusa URL, e.g. https://staging-api.guiruimatcha.com
 *   PUBLISHABLE_KEY            Store publishable API key
 *   STOREFRONT_URL             Optional storefront URL; its pages are checked when set
 *   WHOLESALE_URL              Optional wholesale portal URL; checked when set with WHOLESALE_PUBLISHABLE_KEY
 *   WHOLESALE_PUBLISHABLE_KEY  Optional wholesale publishable API key
 *   CF_ACCESS_CLIENT_ID        Optional Cloudflare Access service token ID, for staging
 *   CF_ACCESS_CLIENT_SECRET    Optional Cloudflare Access service token secret. Set both
 *                              or neither. Sent as CF-Access-Client-Id/-Secret on the
 *                              storefront and wholesale page requests only, never to
 *                              BACKEND_URL. A 401/403 or an Access login page fails
 *                              fast instead of being retried as a warm-up.
 *   SMOKE_MODE                 "full" (default) also builds a cart and checks the
 *                              catalog, promotion and free shipping. "readonly" only
 *                              reads, for production.
 *   WAIT_SECONDS               How long to wait for /health, and for each storefront
 *                              page to render after a fresh deploy (default 180)
 */

const BACKEND_URL = (process.env.BACKEND_URL || "").replace(/\/$/, "")
const STOREFRONT_URL = (process.env.STOREFRONT_URL || "").replace(/\/$/, "")
const WHOLESALE_URL = (process.env.WHOLESALE_URL || "").replace(/\/$/, "")
const PUBLISHABLE_KEY = process.env.PUBLISHABLE_KEY || ""
const WHOLESALE_PUBLISHABLE_KEY = process.env.WHOLESALE_PUBLISHABLE_KEY || ""
const MODE = process.env.SMOKE_MODE || "full"
const WAIT_SECONDS = Number(process.env.WAIT_SECONDS || 180)
const STOREFRONT_RETRY_MS = Number(process.env.STOREFRONT_RETRY_MS || 5000)
const CF_ACCESS_CLIENT_ID = process.env.CF_ACCESS_CLIENT_ID || ""
const CF_ACCESS_CLIENT_SECRET = process.env.CF_ACCESS_CLIENT_SECRET || ""
const ACCESS_HEADERS =
  CF_ACCESS_CLIENT_ID && CF_ACCESS_CLIENT_SECRET
    ? {
        "cf-access-client-id": CF_ACCESS_CLIENT_ID,
        "cf-access-client-secret": CF_ACCESS_CLIENT_SECRET,
      }
    : undefined

const RETAIL_CATALOG = {
  "ceremonial-matcha": {
    "GR-CM-T30": { usd: 38, cad: 52 },
    "GR-CM-S12": { usd: 30, cad: 42 },
    "GR-CM-R30": { usd: 28, cad: 39 },
  },
  "roasted-hojicha": {
    "GR-HJ-T30": { usd: 22, cad: 30 },
    "GR-HJ-S12": { usd: 18, cad: 25 },
    "GR-HJ-R30": { usd: 18, cad: 25 },
  },
  "ritual-preparation-set": { "GR-SET-RP": { usd: 79, cad: 109 } },
}

const CATALOG_PATHS = [
  "/store/products",
  "/store/product-variants",
  "/store/product-categories",
  "/store/collections",
]

const RITUAL_PHOTOS = [
  "ritual-preparation-set-hero-cutout.webp",
  "ritual-chawan-photo.webp",
  "ritual-whisk-upright-cutout.webp",
  "ritual-whisk-stand-photo.webp",
  "ritual-spoon-photo.webp",
  "ritual-gilded-iron-glaze-detail.webp",
  "ritual-ceramic-rim-detail.webp",
]

const STANDING_ORDERS_PATH = "/store/standing-orders"

let failures = 0
const pass = (msg) => console.log(`  ok    ${msg}`)
const fail = (msg) => {
  failures++
  console.log(`  FAIL  ${msg}`)
}
const check = (cond, msg) => (cond ? pass(msg) : fail(msg))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function store(path, body, key = PUBLISHABLE_KEY) {
  const res = await fetch(`${BACKEND_URL}${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      "x-publishable-api-key": key,
      "content-type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(`${path} -> ${res.status} ${JSON.stringify(json).slice(0, 300)}`)
  }
  return json
}

async function waitForHealth() {
  const deadline = Date.now() + WAIT_SECONDS * 1000
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BACKEND_URL}/health`)
      if (res.ok) return true
    } catch {
      // not up yet
    }
    await sleep(3000)
  }
  return false
}

async function regionalCatalog(regionId) {
  const { products } = await store(
    `/store/products?limit=100&region_id=${regionId}&fields=handle,*variants,*variants.calculated_price`
  )
  return new Map(products.map((product) => [product.handle, product]))
}

function checkRetailCatalog(products, currency) {
  for (const [handle, variants] of Object.entries(RETAIL_CATALOG)) {
    const product = products.get(handle)
    check(product, `${handle} is published in ${currency.toUpperCase()}`)
    if (!product) continue
    for (const [sku, prices] of Object.entries(variants)) {
      const variant = product.variants?.find((v) => v.sku === sku)
      const price = variant?.calculated_price
      check(
        price?.currency_code === currency && Number(price.calculated_amount) === prices[currency],
        `${sku} costs ${prices[currency]} ${currency.toUpperCase()} (got ${price?.calculated_amount ?? "no price"})`
      )
    }
  }
}

async function backendChecks() {
  console.log(`Backend ${BACKEND_URL} (${MODE})`)
  check(await waitForHealth(), "/health responds")

  const { regions } = await store("/store/regions")
  const us = regions.find((r) => r.countries?.some((c) => c.iso_2 === "us"))
  const ca = regions.find((r) => r.countries?.some((c) => c.iso_2 === "ca"))
  check(us && ca, "US and Canada regions exist")
  if (!us) return

  const usCatalog = await regionalCatalog(us.id)
  check(usCatalog.size > 0, `${usCatalog.size} published products`)
  check(!usCatalog.has("bamboo-whisk"), "standalone bamboo whisk is unpublished")

  if (MODE === "readonly") return

  checkRetailCatalog(usCatalog, "usd")
  if (ca) checkRetailCatalog(await regionalCatalog(ca.id), "cad")

  const tins = [
    usCatalog.get("ceremonial-matcha")?.variants?.find((v) => v.sku === "GR-CM-T30"),
    usCatalog.get("roasted-hojicha")?.variants?.find((v) => v.sku === "GR-HJ-T30"),
  ]
  if (tins.some((v) => !v)) {
    fail("30g tin variants found")
    return
  }

  let { cart } = await store("/store/carts", { region_id: us.id })
  for (const [index, variant] of tins.entries()) {
    const updated = await store(`/store/carts/${cart.id}/line-items`, {
      variant_id: variant.id,
      quantity: index === 0 ? 2 : 1,
    })
    cart = updated.cart
  }
  ;({ cart } = await store(
    `/store/carts/${cart.id}?fields=item_total,discount_total,*promotions`
  ))
  check(
    cart.promotions?.some((p) => p.code === "TRIO") && cart.discount_total > 0,
    `third tin half price applied (discount ${cart.discount_total})`
  )

  ;({ cart } = await store(`/store/carts/${cart.id}`, {
    promo_codes: ["WELCOME10"],
  }))
  ;({ cart } = await store(
    `/store/carts/${cart.id}?fields=item_total,discount_total,*promotions`
  ))
  check(
    cart.promotions?.some((p) => p.code === "WELCOME10"),
    `coupon code WELCOME10 applied (discount ${cart.discount_total})`
  )

  await store(`/store/carts/${cart.id}`, {
    shipping_address: { country_code: "us", postal_code: "97201" },
  })
  const { shipping_options } = await store(
    `/store/shipping-options?cart_id=${cart.id}`
  )
  // Over the threshold, paid standard hides and Free Standard Shipping shows
  // (release 2026-12-10, retail-free-shipping.ts).
  const free = shipping_options.find((o) => o.type?.code === "free-standard")
  const paidStandard = shipping_options.find((o) => o.type?.code === "standard")
  check(
    free && Number(free.amount) === 0 && !paidStandard,
    `standard shipping free over the threshold (item total ${cart.item_total})`
  )
}

async function storefrontChecks() {
  if (!STOREFRONT_URL) return
  console.log(`Storefront ${STOREFRONT_URL}`)
  const pages = [
    ["/us", "Guirui Matcha", "guirui-wordmark.svg"],
    ["/us/products/ceremonial-matcha", "Ceremonial Matcha"],
    ["/us", "Ceremonial Matcha"],
    ["/us/policies/returns", "Unopened tea and unused teaware"],
    ["/us/faq", "Frequently asked questions"],
  ]
  if (MODE === "full") {
    pages.push(...RITUAL_PHOTOS.map((file) => [`/images/products/${file}`, "WEBP"]))
    for (const country of ["us", "ca"]) {
      pages.push(
        [`/${country}`, "tea-garden.webp", "Home Grown."],
        [
          `/${country}/origin`,
          "harvest-tea-pickers.webp",
          "tea-garden-shaded-rows.webp",
          "tea-leaves-under-netting.webp",
          "finely milled into powder",
        ],
        [
          `/${country}/products/ritual-preparation-set`,
          "Ritual Preparation Set",
          ...RITUAL_PHOTOS,
          "Four tools for preparing matcha",
        ],
        [`/${country}/products/bamboo-whisk`, "Ritual Preparation Set", RITUAL_PHOTOS[0]],
        [`/${country}/brew`, "whisking-matcha.mp4"],
        [`/${country}/brew/usucha`, "Step by step"],
        [`/${country}/journal/whisk-without-lumps`, "How to whisk matcha without lumps"],
      )
    }
  }
  let homeHtml = ""
  for (const [path, ...texts] of MODE === "readonly" ? pages.slice(0, 1) : pages) {
    const { ok, detail, html } = await waitForPage(path, texts)
    check(ok, `${path} renders (${detail})`)
    if (ok && path === "/us" && !homeHtml) homeHtml = html
  }

  // Loading the files directly is not enough: the page can point its images at a
  // URL that is refused (for example /cdn-cgi/image behind Cloudflare Access).
  for (const src of extractImageSources(homeHtml).slice(0, MAX_RENDERED_IMAGES)) {
    const { ok, detail } = await checkRenderedImage(src)
    check(ok, `${src} loads (${detail})`)
  }
}

async function wholesaleChecks() {
  if (!WHOLESALE_URL || !WHOLESALE_PUBLISHABLE_KEY) return
  console.log(`Wholesale ${WHOLESALE_URL}`)

  // The catalog and standing orders need a signed-in wholesale account, in the
  // API as well as the site.
  for (const path of [...CATALOG_PATHS, STANDING_ORDERS_PATH]) {
    const { status } = await fetch(`${BACKEND_URL}${path}`, {
      headers: { "x-publishable-api-key": WHOLESALE_PUBLISHABLE_KEY },
    })
    check(status === 401, `${path} refuses anonymous wholesale visitors (${status})`)
  }

  // These read the built site, not the API: the key and site URL are fixed at
  // build time, so a wrong build shows no teas or a retail canonical.
  for (const [path, ...texts] of [
    ["/us", "Wholesale", `rel="canonical" href="${WHOLESALE_URL}/us"`, "mist-matcha-1kg-cutout"],
    ["/us/store", "Sign in to see the wholesale catalog."],
    ["/us/apply", "Apply"],
  ]) {
    const { ok, detail } = await waitForPage(path, texts, WHOLESALE_URL)
    check(ok, `${path} renders (${detail})`)
  }
}

const MAX_RENDERED_IMAGES = 6

/** The distinct `<img src>` values in a page, without inline data or blob images. */
function extractImageSources(html) {
  const sources = new Set()
  for (const match of String(html ?? "").matchAll(/<img\b[^>]*?\bsrc="([^"]+)"/g)) {
    const src = match[1].replace(/&amp;/g, "&")
    if (!src.startsWith("data:") && !src.startsWith("blob:")) sources.add(src)
  }
  return [...sources]
}

/**
 * Fetch an image URL the way the browser would. Access headers go only to the
 * storefront's own origin, never to a third-party image host.
 */
async function checkRenderedImage(src, baseUrl = STOREFRONT_URL) {
  try {
    const resolved = new URL(src, baseUrl)
    const sameOrigin = resolved.origin === new URL(baseUrl).origin
    const res = await fetch(resolved, {
      redirect: "follow",
      headers: sameOrigin ? ACCESS_HEADERS : undefined,
    })
    const type = (res.headers.get("content-type") || "").toLowerCase()
    await res.arrayBuffer()
    if (sameOrigin && isAccessRefusal(res)) {
      return { ok: false, detail: `${res.status}, Cloudflare Access refused the image request` }
    }
    if (!res.ok) return { ok: false, detail: String(res.status) }
    if (!type.startsWith("image/")) return { ok: false, detail: `${res.status}, not an image (${type || "no type"})` }
    return { ok: true, detail: `${res.status} ${type}` }
  } catch (error) {
    return { ok: false, detail: `unreachable: ${error.message}` }
  }
}

function isAccessRefusal(res) {
  let host = ""
  try {
    host = new URL(res.url).hostname
  } catch {
    // no usable final URL
  }
  return host.endsWith("cloudflareaccess.com") || res.status === 401 || res.status === 403
}

/**
 * Coolify reports a deploy finished while the storefront container is still
 * warming up behind the proxy, so a first request can return 502/503. Retry
 * until the page renders or the wait runs out; a real outage still fails.
 */
async function waitForPage(path, texts, baseUrl = STOREFRONT_URL) {
  const deadline = Date.now() + WAIT_SECONDS * 1000
  let detail = "no response"
  while (true) {
    try {
      const res = await fetch(`${baseUrl}${path}`, {
        redirect: "follow",
        headers: ACCESS_HEADERS,
      })
      const html = await res.text()
      // Access refusals are not a warm-up: retrying cannot fix them.
      if (isAccessRefusal(res)) {
        return {
          ok: false,
          detail: `${res.status}, Cloudflare Access refused the request: check CF_ACCESS_CLIENT_ID/SECRET`,
        }
      }
      const missing = texts.find((text) => !html.includes(text))
      detail = String(res.status)
      if (res.ok && !missing) return { ok: true, detail, html }
      if (res.ok) detail = `${res.status}, missing "${missing}"`
    } catch (error) {
      detail = `unreachable: ${error.message}`
    }
    if (Date.now() + STOREFRONT_RETRY_MS > deadline) return { ok: false, detail }
    await sleep(STOREFRONT_RETRY_MS)
  }
}

if (Boolean(CF_ACCESS_CLIENT_ID) !== Boolean(CF_ACCESS_CLIENT_SECRET)) {
  console.error("CF_ACCESS_CLIENT_ID and CF_ACCESS_CLIENT_SECRET must be set together")
  process.exit(2)
}

if (!BACKEND_URL || !PUBLISHABLE_KEY) {
  console.error("BACKEND_URL and PUBLISHABLE_KEY are required")
  process.exit(2)
}

try {
  await backendChecks()
  await storefrontChecks()
  await wholesaleChecks()
} catch (error) {
  fail(error.message)
}

if (failures > 0) {
  console.log(`\n${failures} check(s) failed`)
  process.exit(1)
}
console.log("\nAll smoke checks passed")
