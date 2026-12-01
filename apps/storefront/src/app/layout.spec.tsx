import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import Link from "next/link"
import type { ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import CheckoutLayout from "./[countryCode]/(checkout)/layout"
import CheckoutNotFound from "./[countryCode]/(checkout)/not-found"
import PageLayout from "./[countryCode]/(main)/layout"
import PageNotFound from "./[countryCode]/(main)/not-found"
import RootLayout from "./layout"
import RootNotFound from "./not-found"

vi.mock("@lib/data/cart", () => ({ retrieveCart: async () => null }))
vi.mock("@lib/data/customer", () => ({ retrieveCustomer: async () => null }))
vi.mock("@modules/layout/components/cart-mismatch-banner", () => ({ default: () => null }))
vi.mock("@modules/shipping/components/free-shipping-price-nudge", () => ({
  default: () => null,
}))
vi.mock("@modules/layout/templates/nav", () => ({
  default: () => (
    <div>
      <header>
        <nav><Link href="/">Home</Link></nav>
      </header>
    </div>
  ),
}))
vi.mock("@modules/layout/templates/footer", () => ({
  default: () => <footer>Store footer</footer>,
}))

function renderShell(children: ReactNode) {
  const markup = renderToStaticMarkup(<RootLayout>{children}</RootLayout>)
  const { body } = new DOMParser().parseFromString(markup, "text/html")
  render(<div dangerouslySetInnerHTML={{ __html: body.innerHTML }} />)
}

function expectMain(heading: string) {
  const main = screen.getByRole("main")
  expect(main).toHaveAttribute("id", "main-content")
  expect(main).toHaveAttribute("tabindex", "-1")
  expect(within(main).getByRole("heading", { name: heading })).toBeInTheDocument()
  return main
}

describe("storefront landmarks", () => {
  it("renders the skip link as the first tab stop, targeting the single main between the header and footer", async () => {
    const user = userEvent.setup()
    renderShell(await PageLayout({ children: <h1>Matcha</h1> }))

    const main = expectMain("Matcha")
    expect(main.previousElementSibling).toContainElement(screen.getByRole("banner"))
    expect(main.nextElementSibling).toBe(screen.getByRole("contentinfo"))
    const skip = screen.getByRole("link", { name: "Skip to content" })
    expect(skip).toHaveAttribute("href", "#main-content")
    await user.tab()
    expect(skip).toHaveFocus()
  })

  it("puts the checkout navigation outside the single main", () => {
    renderShell(<CheckoutLayout><h1>Checkout</h1></CheckoutLayout>)

    const main = expectMain("Checkout")
    expect(main.previousElementSibling).toBe(screen.getByRole("banner"))
    expect(screen.getByRole("navigation", { name: "Checkout" }).closest("main")).toBeNull()
  })

  it.each([
    { shell: "root", renderPage: async () => <RootNotFound /> },
    { shell: "retail", renderPage: async () => PageLayout({ children: <PageNotFound /> }) },
    {
      shell: "checkout",
      renderPage: async () => <CheckoutLayout>{await CheckoutNotFound()}</CheckoutLayout>,
    },
  ])("gives the $shell not-found page one main and a skip link", async ({ renderPage }) => {
    renderShell(await renderPage())

    expectMain("Page not found")
    expect(screen.getByRole("link", { name: "Skip to content" })).toHaveAttribute(
      "href",
      "#main-content"
    )
  })
})
