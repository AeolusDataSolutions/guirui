// Run with: node --test scripts/tests/smoke-test.test.mjs
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import http from "node:http"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

const SCRIPT = fileURLToPath(new URL("../smoke-test.mjs", import.meta.url))

const listen = (handler) =>
  new Promise((resolve) => {
    const server = http.createServer(handler)
    server.listen(0, "127.0.0.1", () => resolve(server))
  })

const json = (res, body) => {
  res.writeHead(200, { "content-type": "application/json" })
  res.end(JSON.stringify(body))
}

const backend = (onProducts) =>
  listen((req, res) => {
    if (req.url === "/health") return json(res, {})
    if (req.url.startsWith("/store/regions")) {
      return json(res, {
        regions: [
          { id: "reg_us", countries: [{ iso_2: "us" }] },
          { id: "reg_ca", countries: [{ iso_2: "ca" }] },
        ],
      })
    }
    if (onProducts) return onProducts(req, res)
    return json(res, { products: [{ handle: "x", variants: [] }] })
  })

// Storefront that answers 503 for the first `warmupRequests` requests.
const storefront = (warmupRequests) => {
  let seen = 0
  return listen((req, res) => {
    seen++
    if (seen <= warmupRequests) {
      res.writeHead(503)
      return res.end("warming up")
    }
    res.writeHead(200, { "content-type": "text/html" })
    res.end("<html>Guirui Matcha /images/brand/guirui-wordmark.svg</html>")
  })
}

// Storefront whose home page shows one image; `imageHandler` answers that image URL.
const storefrontWithImage = (imageSrc, imageHandler) =>
  listen((req, res) => {
    if (req.url === imageSrc) return imageHandler(req, res)
    res.writeHead(200, { "content-type": "text/html" })
    res.end(
      `<html>Guirui Matcha /images/brand/guirui-wordmark.svg <img alt="tin" src="${imageSrc}"/></html>`
    )
  })

test("passes when the images on the home page load", async () => {
  const imageSrc = "/images/products/tin.webp"
  const [b, s] = [
    await backend(),
    await storefrontWithImage(imageSrc, (req, res) => {
      res.writeHead(200, { "content-type": "image/webp" })
      res.end("webp")
    }),
  ]
  try {
    const { code, output } = await runSmoke(b, s)
    assert.equal(code, 0, output)
    assert.match(output, /ok .*\/images\/products\/tin\.webp loads/)
  } finally {
    b.close()
    s.close()
  }
})

test("fails when an image on the home page is refused", async () => {
  const imageSrc = "/cdn-cgi/image/width=640,quality=75,format=auto/images/products/tin.webp"
  const [b, s] = [
    await backend(),
    await storefrontWithImage(imageSrc, (req, res) => {
      res.writeHead(403)
      res.end("forbidden")
    }),
  ]
  try {
    const { code, output } = await runSmoke(b, s)
    assert.equal(code, 1, output)
    assert.match(output, /FAIL .*tin\.webp loads/)
  } finally {
    b.close()
    s.close()
  }
})

test("fails when an image URL answers with a page instead of an image", async () => {
  const imageSrc = "/images/products/tin.webp"
  const [b, s] = [
    await backend(),
    await storefrontWithImage(imageSrc, (req, res) => {
      res.writeHead(200, { "content-type": "text/html" })
      res.end("<html>Sign in</html>")
    }),
  ]
  try {
    const { code, output } = await runSmoke(b, s)
    assert.equal(code, 1, output)
    assert.match(output, /FAIL .*tin\.webp loads .*not an image/)
  } finally {
    b.close()
    s.close()
  }
})

const ACCESS_ID = "test-id.access"
const ACCESS_SECRET = "test-secret-value"
const hasAccessHeaders = (req) =>
  req.headers["cf-access-client-id"] === ACCESS_ID &&
  req.headers["cf-access-client-secret"] === ACCESS_SECRET

const wholesale = ({ requireAccess = false, retailBuild = false } = {}) =>
  listen((req, res) => {
    if (requireAccess && !hasAccessHeaders(req)) {
      res.writeHead(403)
      return res.end("forbidden")
    }
    res.writeHead(200, { "content-type": "text/html" })
    if (req.url === "/us/apply") {
      return res.end("<html>Apply for a wholesale account</html>")
    }
    if (req.url === "/us/store") {
      return res.end(
        retailBuild
          ? `<html><a href="/us/products/ceremonial-matcha">Tea</a></html>`
          : "<html>Sign in to see the wholesale catalog.</html>"
      )
    }
    const origin = retailBuild ? "https://guiruimatcha.com" : `http://${req.headers.host}`
    return res.end(
      `<html><link rel="canonical" href="${origin}/us"/>Guirui Matcha Wholesale ${
        retailBuild ? "" : "mist-matcha-1kg-cutout.webp"
      }</html>`
    )
  })

const runSmoke = (backendServer, storefrontServer, env = {}) =>
  new Promise((resolve) => {
    const url = (s) => `http://127.0.0.1:${s.address().port}`
    const child = spawn(process.execPath, [SCRIPT], {
      env: {
        ...process.env,
        BACKEND_URL: url(backendServer),
        STOREFRONT_URL: storefrontServer ? url(storefrontServer) : "",
        PUBLISHABLE_KEY: "pk_test",
        WHOLESALE_URL: "",
        WHOLESALE_PUBLISHABLE_KEY: "",
        SMOKE_MODE: "readonly",
        STOREFRONT_RETRY_MS: "50",
        ...env,
      },
    })
    let output = ""
    child.stdout.on("data", (d) => (output += d))
    child.stderr.on("data", (d) => (output += d))
    child.on("close", (code) => resolve({ code, output }))
  })

test("passes once a warming-up storefront starts answering", async () => {
  const [b, s] = [await backend(), await storefront(3)]
  try {
    const { code, output } = await runSmoke(b, s)
    assert.equal(code, 0, output)
    assert.match(output, /\/us renders \(200\)/)
  } finally {
    b.close()
    s.close()
  }
})

test("fails when the storefront never recovers", async () => {
  const [b, s] = [await backend(), await storefront(Infinity)]
  try {
    const { code, output } = await runSmoke(b, s, { WAIT_SECONDS: "1" })
    assert.equal(code, 1, output)
    assert.match(output, /FAIL .*\/us renders \(503\)/)
  } finally {
    b.close()
    s.close()
  }
})

test("passes the wholesale checks when the API refuses anonymous visitors", async () => {
  const seenKeys = []
  let sawBackendAuth = false
  const b = await backend((req, res) => {
    seenKeys.push(req.headers["x-publishable-api-key"])
    if (
      req.headers.authorization ||
      req.headers["cf-access-client-id"] ||
      req.headers["cf-access-client-secret"]
    ) {
      sawBackendAuth = true
    }
    if (req.headers["x-publishable-api-key"] === "pk_wholesale") {
      res.writeHead(401)
      return res.end("{}")
    }
    return json(res, { products: [{ handle: "x", variants: [] }] })
  })
  const s = await storefront(0)
  const w = await wholesale({ requireAccess: true })
  try {
    const { code, output } = await runSmoke(b, s, {
      WHOLESALE_URL: `http://127.0.0.1:${w.address().port}`,
      WHOLESALE_PUBLISHABLE_KEY: "pk_wholesale",
      CF_ACCESS_CLIENT_ID: ACCESS_ID,
      CF_ACCESS_CLIENT_SECRET: ACCESS_SECRET,
    })
    assert.equal(code, 0, output)
    assert.equal(sawBackendAuth, false)
    assert.ok(seenKeys.includes("pk_wholesale"))
    assert.match(output, /ok .*\/store\/products refuses anonymous/)
    assert.match(output, /ok .*\/store\/standing-orders refuses anonymous/)
    assert.match(output, /\/us renders \(200\)/)
    assert.match(output, /\/us\/apply renders \(200\)/)
    assert.doesNotMatch(output, new RegExp(ACCESS_SECRET))
  } finally {
    b.close()
    s.close()
    w.close()
  }
})

test("exits 2 when only one Cloudflare Access variable is set", async () => {
  const b = await backend()
  try {
    for (const env of [
      { CF_ACCESS_CLIENT_ID: ACCESS_ID },
      { CF_ACCESS_CLIENT_SECRET: ACCESS_SECRET },
    ]) {
      const { code, output } = await runSmoke(b, null, env)
      assert.equal(code, 2, output)
      assert.match(output, /CF_ACCESS_CLIENT_ID and CF_ACCESS_CLIENT_SECRET/)
      assert.doesNotMatch(output, new RegExp(ACCESS_SECRET))
    }
  } finally {
    b.close()
  }
})

test("fails fast with a clear message when Cloudflare Access refuses the request", async () => {
  const [b, s, w] = [await backend(), await storefront(0), await wholesale({ requireAccess: true })]
  try {
    const started = Date.now()
    const { code, output } = await runSmoke(b, s, {
      WHOLESALE_URL: `http://127.0.0.1:${w.address().port}`,
      WHOLESALE_PUBLISHABLE_KEY: "pk_wholesale",
      WAIT_SECONDS: "60",
    })
    assert.equal(code, 1, output)
    assert.ok(Date.now() - started < 15000, "should not retry for the full wait")
    assert.match(output, /FAIL .*\/us renders \(.*Cloudflare Access refused the request.*CF_ACCESS_CLIENT_ID\/SECRET/)
  } finally {
    b.close()
    s.close()
    w.close()
  }
})

test("fails when an anonymous visitor can read wholesale products", async () => {
  const [b, s, w] = [await backend(), await storefront(0), await wholesale()]
  try {
    const { code, output } = await runSmoke(b, s, {
      WHOLESALE_URL: `http://127.0.0.1:${w.address().port}`,
      WHOLESALE_PUBLISHABLE_KEY: "pk_wholesale",
    })
    assert.equal(code, 1, output)
    assert.match(output, /FAIL .*\/store\/products refuses anonymous/)
    assert.match(output, /FAIL .*\/store\/standing-orders refuses anonymous/)
  } finally {
    b.close()
    s.close()
    w.close()
  }
})

test("fails when the wholesale site was built with the retail key and URL", async () => {
  const [b, s, w] = [await backend(), await storefront(0), await wholesale({ retailBuild: true })]
  try {
    const { code, output } = await runSmoke(b, s, {
      WHOLESALE_URL: `http://127.0.0.1:${w.address().port}`,
      WHOLESALE_PUBLISHABLE_KEY: "pk_wholesale",
      WAIT_SECONDS: "1",
    })
    assert.equal(code, 1, output)
    assert.match(output, /FAIL .*\/us renders/)
    assert.match(output, /FAIL .*\/us\/store renders/)
  } finally {
    b.close()
    s.close()
    w.close()
  }
})

test("skips the wholesale section when WHOLESALE_URL is unset", async () => {
  const [b, s] = [await backend(), await storefront(0)]
  try {
    const { code, output } = await runSmoke(b, s, {
      WHOLESALE_PUBLISHABLE_KEY: "pk_wholesale",
    })
    assert.equal(code, 0, output)
    assert.doesNotMatch(output, /refuses anonymous/)
    assert.doesNotMatch(output, /\/us\/apply/)
  } finally {
    b.close()
    s.close()
  }
})

const retailCatalog = {
  "ceremonial-matcha": { "GR-CM-T30": [38, 52], "GR-CM-S12": [30, 42], "GR-CM-R30": [28, 39] },
  "roasted-hojicha": { "GR-HJ-T30": [22, 30], "GR-HJ-S12": [18, 25], "GR-HJ-R30": [18, 25] },
  "ritual-preparation-set": { "GR-SET-RP": [79, 109] },
}

function retailBackend(lineItems, { wrongCadPrice = false, missingHandle, publishedWhisk = false, oldFreeShipping = false } = {}) {
  let couponApplied = false
  return backend(async (req, res) => {
    const { pathname, searchParams } = new URL(req.url, "http://smoke.test")
    switch (pathname) {
      case "/store/products": {
        const isCad = searchParams.get("region_id") === "reg_ca"
        const products = Object.entries(retailCatalog)
          .filter(([handle]) => handle !== missingHandle)
          .map(([handle, variants]) => ({
            handle,
            variants: Object.entries(variants).map(([sku, [usd, cad]]) => ({
              sku,
              id: sku,
              calculated_price: {
                currency_code: isCad ? "cad" : "usd",
                calculated_amount: isCad
                  ? (wrongCadPrice && sku === "GR-CM-S12" ? cad + 1 : cad)
                  : usd,
              },
            })),
          }))
        if (publishedWhisk) products.push({ handle: "bamboo-whisk", variants: [] })
        return json(res, { products })
      }
      case "/store/carts/cart_1/line-items": {
        let body = ""
        for await (const chunk of req) body += chunk
        lineItems.push(JSON.parse(body))
        return json(res, { cart: { id: "cart_1" } })
      }
      case "/store/carts/cart_1": {
        if (req.method === "POST") {
          let body = ""
          for await (const chunk of req) body += chunk
          couponApplied ||= JSON.parse(body).promo_codes?.includes("WELCOME10")
        }
        const promotions = [{ code: "TRIO" }]
        if (couponApplied) promotions.push({ code: "WELCOME10" })
        return json(res, { cart: { id: "cart_1", item_total: 86, discount_total: 11, promotions } })
      }
      case "/store/shipping-options":
        return json(res, {
          shipping_options: oldFreeShipping
            ? [{ type: { code: "standard" }, amount: 0 }]
            : [{ type: { code: "express" }, amount: 15 }, { type: { code: "free-standard" }, amount: 0 }],
        })
      default:
        return json(res, { cart: { id: "cart_1" } })
    }
  })
}

test("checks all new retail SKUs in USD and CAD and adds three eligible tins for TRIO", async () => {
  const lineItems = []
  const b = await retailBackend(lineItems)
  try {
    const { code, output } = await runSmoke(b, null, { SMOKE_MODE: "full" })
    assert.equal(code, 0, output)
    assert.equal(output.match(/ok .*costs \d+ (USD|CAD)/g)?.length, 14)
    assert.deepEqual(lineItems, [
      { variant_id: "GR-CM-T30", quantity: 2 },
      { variant_id: "GR-HJ-T30", quantity: 1 },
    ])
  } finally {
    b.close()
  }
})

test("fails when standard itself is free instead of the free standard option", async () => {
  const b = await retailBackend([], { oldFreeShipping: true })
  try {
    const { code, output } = await runSmoke(b, null, { SMOKE_MODE: "full" })
    assert.equal(code, 1, output)
    assert.match(output, /FAIL .*standard shipping free over the threshold/)
  } finally {
    b.close()
  }
})

test("fails on a missing set, wrong CAD price, and published standalone whisk", async () => {
  const b = await retailBackend([], { wrongCadPrice: true, missingHandle: "ritual-preparation-set", publishedWhisk: true })
  try {
    const { code, output } = await runSmoke(b, null, { SMOKE_MODE: "full" })
    assert.equal(code, 1, output)
    assert.match(output, /FAIL .*ritual-preparation-set is published/)
    assert.match(output, /FAIL .*standalone bamboo whisk is unpublished/)
    assert.match(output, /FAIL .*GR-CM-S12 costs 42 CAD \(got 43\)/)
  } finally {
    b.close()
  }
})
