import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const listMock = vi.fn()

vi.mock("@lib/config", () => ({
  sdk: {
    store: {
      product: {
        list: (...args: unknown[]) => listMock(...args),
      },
    },
  },
}))

vi.mock("@lib/analytics/posthog", () => ({
  captureEvent: vi.fn(),
}))

vi.mock("next/image", () => ({
  default: ({ alt }: { alt?: string }) => <img alt={alt ?? ""} />,
}))

vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

import Search from "./index"

const MOCK_PRODUCTS = [
  {
    id: "prod_cm",
    title: "Ceremonial Matcha",
    subtitle: "Reserve ceremonial grade",
    handle: "ceremonial-matcha",
    thumbnail: null,
    description: "Reserve ceremonial matcha milled to 5–10 µm.",
    variants: [
      {
        title: "30g Refill",
        calculated_price: { calculated_amount: 35, currency_code: "cad" },
      },
    ],
  },
  {
    id: "prod_hj",
    title: "Light-Roast Hojicha",
    subtitle: "Lightly roasted green tea powder",
    handle: "roasted-hojicha",
    thumbnail: null,
    description: "High-mountain green tea lightly roasted.",
    variants: [
      {
        title: "30g Refill",
        calculated_price: { calculated_amount: 25, currency_code: "cad" },
      },
    ],
  },
  {
    id: "prod_set",
    title: "Ritual Preparation Set",
    subtitle: "Four tools for preparing matcha",
    handle: "ritual-preparation-set",
    thumbnail: null,
    description: "A pouring chawan, bamboo whisk, ceramic whisk stand, and spoon.",
    variants: [
      {
        title: "Set",
        calculated_price: { calculated_amount: 99, currency_code: "cad" },
      },
    ],
  },
]

describe("Search", () => {
  beforeEach(() => {
    listMock.mockReset()
    listMock.mockResolvedValue({ products: MOCK_PRODUCTS })
  })

  it("loads region-priced products on open and finds matches with prices", async () => {
    const user = userEvent.setup()
    render(<Search regionId="reg_ca" currencyCode="cad" />)

    await user.click(screen.getByTestId("nav-search-button"))
    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(1))
    expect(listMock).toHaveBeenCalledWith(
      expect.objectContaining({ region_id: "reg_ca" })
    )

    await user.type(screen.getByTestId("search-input"), "bowl")
    const hits = await screen.findAllByTestId("search-hit-link")
    expect(hits).toHaveLength(1)
    expect(hits[0]).toHaveTextContent("Ritual Preparation Set")
    expect(screen.getByTestId("search-hit-price")).toHaveTextContent("CA$99.00")
  })

  it("shows a helpful empty state with suggestions when nothing matches", async () => {
    const user = userEvent.setup()
    render(<Search regionId="reg_ca" currencyCode="cad" />)

    await user.click(screen.getByTestId("nav-search-button"))
    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(1))

    await user.type(screen.getByTestId("search-input"), "espresso")
    const empty = await screen.findByTestId("search-no-results")
    expect(empty).toHaveTextContent(/No products found for "espresso"/)
    expect(empty).toHaveTextContent(/Try searching for matcha, hojicha, roasted, or whisk/)
    expect(empty).toHaveTextContent("Ceremonial Matcha")
  })
})
