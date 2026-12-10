// Browser regression test: picking a format and adding to cart must update the
// header "Cart (N)" and open the cart popup, every time.
//
// Not part of the build and not a dependency of the app. Needs a running
// storefront + backend and Playwright available to Node:
//
//   BASE_URL=http://localhost:8000 node e2e/add-to-cart.mjs
//
// Options (environment): HANDLE (defaults to checking both retail teas), COUNTRY (us),
// RUNS (runs per format, default 5), MIN_DELAY_MS / MAX_DELAY_MS (wait between
// choosing the format and clicking add, default 1000 / 3000; use 0 / 0 for an
// immediate click).
import { chromium } from "playwright"

const base = process.env.BASE_URL ?? "http://localhost:8000"
const handles = process.env.HANDLE
  ? [process.env.HANDLE]
  : ["ceremonial-matcha", "roasted-hojicha"]
const country = process.env.COUNTRY ?? "us"
const runs = Number(process.env.RUNS ?? 5)
const minDelay = Number(process.env.MIN_DELAY_MS ?? 1000)
const maxDelay = Number(process.env.MAX_DELAY_MS ?? 3000)

const options = '[data-testid="option-button"]:visible'
const addButton = '[data-testid="add-product-button"]:visible'
const cartLink = '[data-testid="nav-cart-link"]'
const dropdown = '[data-testid="nav-cart-dropdown"]'

const browser = await chromium.launch()
let failures = 0
let total = 0

for (const handle of handles) {
  const url = `${base}/${country}/products/${handle}`
  const probe = await browser.newPage()
  await probe.goto(url, { waitUntil: "networkidle" })
  await probe.locator(options).first().waitFor()
  const formats = await probe.locator(options).allTextContents()
  await probe.close()
  if (
    !formats.includes("Refillable Tin + 30g Refill") ||
    !formats.includes("30g Refill") ||
    formats.some((format) => /stick/i.test(format))
  ) {
    failures++
    total++
    console.log(`FAIL ${handle}: expected the refillable tin and refill, and no sticks, saw ${formats.join(", ")}`)
    continue
  }
  console.log(`${handle}: ${formats.length} formats, ${runs} runs each`)

  for (const label of formats) {
    for (let run = 0; run < runs; run++) {
      total++
      const context = await browser.newContext({
        viewport: { width: 1280, height: 900 },
      })
      const page = await context.newPage()
      await page.goto(url, { waitUntil: "networkidle" })

      const button = page.getByRole("button", { name: label, exact: true })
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

        // Add two more to the existing cart using the quantity stepper.
        await page.getByRole("button", { name: "Increase quantity" }).click()
        await page.locator(addButton).click()
        await page.waitForFunction(
          (sel) => /Cart \(3\)/.test(document.querySelector(sel)?.textContent ?? ""),
          cartLink,
          { timeout: 8000 }
        )
      } catch {
        problem = `header reads "${await page.locator(cartLink).innerText()}", popup ${
          (await page.locator(dropdown).isVisible()) ? "open" : "closed"
        }`
      }

      if (problem) failures++
      console.log(`${problem ? "FAIL" : "PASS"} ${handle} "${label}" ${problem}`)
      await context.close()
    }
  }
}

await browser.close()
console.log(`${total - failures}/${total} passed`)
process.exit(failures ? 1 : 0)
