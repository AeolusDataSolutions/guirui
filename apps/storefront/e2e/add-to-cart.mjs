// Browser regression test: picking a format and adding to cart must update the
// header "Cart (N)" and open the cart popup, every time.
//
// Not part of the build and not a dependency of the app. Needs a running
// storefront + backend and Playwright available to Node:
//
//   BASE_URL=http://localhost:8000 node e2e/add-to-cart.mjs
//
// Options (environment): HANDLE (default 01-mist-matcha), COUNTRY (us),
// RUNS (runs per format, default 5), MIN_DELAY_MS / MAX_DELAY_MS (wait between
// choosing the format and clicking add, default 1000 / 3000; use 0 / 0 for an
// immediate click).
import { chromium } from "playwright"

const base = process.env.BASE_URL ?? "http://localhost:8000"
const handle = process.env.HANDLE ?? "01-mist-matcha"
const country = process.env.COUNTRY ?? "us"
const runs = Number(process.env.RUNS ?? 5)
const minDelay = Number(process.env.MIN_DELAY_MS ?? 1000)
const maxDelay = Number(process.env.MAX_DELAY_MS ?? 3000)

const url = `${base}/${country}/products/${handle}`
const options = '[data-testid="option-button"]:visible'
const addButton = '[data-testid="add-product-button"]:visible'
const cartLink = '[data-testid="nav-cart-link"]'
const dropdown = '[data-testid="nav-cart-dropdown"]'

const browser = await chromium.launch()
let failures = 0
let total = 0

const probe = await browser.newPage()
await probe.goto(url, { waitUntil: "networkidle" })
await probe.locator(options).first().waitFor()
const formats = await probe.locator(options).count()
await probe.close()
console.log(`${handle}: ${formats} formats, ${runs} runs each`)

for (let format = 0; format < formats; format++) {
  for (let run = 0; run < runs; run++) {
    total++
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
    })
    const page = await context.newPage()
    await page.goto(url, { waitUntil: "networkidle" })

    const button = page.locator(options).nth(format)
    const label = (await button.innerText()).replace(/\s+/g, " ").slice(0, 24)
    await button.click()
    await page.waitForTimeout(minDelay + Math.random() * (maxDelay - minDelay))
    await page.locator(addButton).click()

    let problem = ""
    try {
      await page.waitForFunction(
        (sel) => /Cart \(1\)/.test(document.querySelector(sel)?.textContent ?? ""),
        cartLink,
        { timeout: 8000 }
      )
      await page.locator(dropdown).waitFor({ state: "visible", timeout: 3000 })

      // a second add to the now existing cart must update it as well
      await page.locator(addButton).click()
      await page.waitForFunction(
        (sel) => /Cart \(2\)/.test(document.querySelector(sel)?.textContent ?? ""),
        cartLink,
        { timeout: 8000 }
      )
    } catch {
      problem = `header reads "${await page.locator(cartLink).innerText()}", popup ${
        (await page.locator(dropdown).isVisible()) ? "open" : "closed"
      }`
    }

    if (problem) failures++
    console.log(`${problem ? "FAIL" : "PASS"} format ${format} "${label}" ${problem}`)
    await context.close()
  }
}

await browser.close()
console.log(`${total - failures}/${total} passed`)
process.exit(failures ? 1 : 0)
