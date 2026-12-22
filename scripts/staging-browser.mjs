import assert from "node:assert/strict"
import { chromium } from "playwright-core"

const retail = "https://staging.guiruimatcha.com"
const wholesale = "https://staging-wholesale.guiruimatcha.com"
const access = {
  "CF-Access-Client-Id": process.env.CF_ACCESS_CLIENT_ID,
  "CF-Access-Client-Secret": process.env.CF_ACCESS_CLIENT_SECRET,
}
assert.ok(Object.values(access).every(Boolean), "Missing staging Access credentials")

const browser = await chromium.launch({ channel: "chrome" })
async function check(origin, path, scenario) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  })
  try {
    const page = await context.newPage()
    const session = await context.newCDPSession(page)
    // CDP overrides apply to one request only, including across redirects.
    await session.send("Fetch.enable", { patterns: [
      { urlPattern: origin + "/*" },
      { urlPattern: "https://js.stripe.com/*" },
    ] })
    let stripeRequests = 0
    session.on("Fetch.requestPaused", async ({ requestId, request }) => {
      const send = (method, options = {}) =>
        session.send("Fetch." + method, { requestId, ...options }).catch(() => {})
      if (new URL(request.url).origin !== origin) {
        stripeRequests++
        if (scenario === "delayed") return // exercise the form's own timeout
        return send("failRequest", { errorReason: "Failed" })
      }
      const headers = Object.entries({ ...request.headers, ...access })
        .map(([name, value]) => ({ name, value }))
      await send("continueRequest", { headers })
    })
    const failures = []
    page.on("pageerror", error => failures.push(error.name))
    await page.addInitScript(() => {
      window.violations = []
      document.addEventListener("securitypolicyviolation", e => window.violations.push(e.effectiveDirective))
      new PerformanceObserver(list => {
        window.paint = list.getEntries().at(-1).startTime
      }).observe({ type: "largest-contentful-paint", buffered: true })
    })
    if (scenario === "delayed") {
      await session.send("Network.enable")
      await session.send("Network.emulateNetworkConditions", {
        offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 93750,
      })
      await session.send("Emulation.setCPUThrottlingRate", { rate: 4 })
    }
    console.log("Checking", origin, path, scenario)
    const response = await page.goto(origin + path, { waitUntil: "load", timeout: 45000 })
    assert.equal(response.status(), 200)
    assert.equal(new URL(page.url()).origin, origin)
    const policy = response.headers()["content-security-policy"] || ""
    const scripts = policy.split(";").find(rule => rule.trim().startsWith("script-src "))
    assert.match(scripts, /'nonce-/)
    assert.doesNotMatch(scripts, /unsafe-inline|unsafe-eval/)
    if (scenario === "home") {
      await page.locator("#lineup").waitFor()
      assert.equal(await page.locator("#lineup li[data-testid^=lineup-]").count(), 3)
      assert.ok(await page.locator('#lineup a[href*="v_id"]').count() >= 2)
      await page.waitForFunction(() => [...document.images].some(img =>
        img.currentSrc.endsWith("/tea-garden-portrait.avif") && img.naturalWidth))
    } else if (scenario === "origin" || scenario === "brew") {
      const hero = scenario === "origin" ? "tea-garden-aerial.avif" : "hero-brew.avif"
      await page.waitForFunction(file => [...document.images].some(img =>
        img.currentSrc.endsWith("/mobile/" + file) && img.naturalWidth), hero)
    } else if (scenario === "grid") {
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      await page.waitForFunction(() => [...document.images].filter(img =>
        img.currentSrc.includes("/grid/") && img.naturalWidth).length >= 6)
      const fonts = await page.locator('link[rel="preload"][as="font"]').evaluateAll(
        links => links.map(link => link.href))
      assert.equal(fonts.length, 2)
      assert.ok(fonts.every(url => url.endsWith("-normal.woff2")))
    } else {
      await page.waitForFunction(() => window.paint > 0)
      const paint = await page.evaluate(() => window.paint)
      if (scenario === "delayed" && paint > 2500) {
        console.log("::warning::Wholesale application LCP exceeded 2500 ms", paint)
      }
      assert.equal(stripeRequests, 0)
      const name = page.locator("#application-name")
      await name.fill("Staging test")
      await page.getByRole("button", { name: /autocomplete/i }).click()
      await page.getByText(/lookup is unavailable/i).waitFor({ timeout: 20000 })
      assert.ok(stripeRequests > 0)
      assert.equal(await name.inputValue(), "Staging test")
      assert.ok(await page.locator("#application-address").isVisible())
    }
    assert.deepEqual(failures, [])
    assert.deepEqual(await page.evaluate(() => window.violations), [])
  } finally {
    await context.close()
  }
}

try {
  for (const market of ["/us", "/ca"]) {
    await check(retail, market, "home")
    await check(retail, market + "/origin", "origin")
    await check(retail, market + "/brew", "brew")
    await check(wholesale, market, "grid")
    await check(wholesale, market + "/apply", "blocked")
    await check(wholesale, market + "/apply", "delayed")
  }
} finally {
  await browser.close()
}
