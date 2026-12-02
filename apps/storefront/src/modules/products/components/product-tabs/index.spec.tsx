import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { HttpTypes } from "@medusajs/types"
import { describe, expect, it } from "vitest"
import { SelectedVariantProvider, useSelectedVariant } from "@modules/products/context/selected-variant"
import ProductTabs from "./index"

const matcha = {
  handle: "ceremonial-matcha",
  metadata: {
    kind: "matcha",
    tasting_notes: "Steamed edamame, cream, lingering sweetness",
    use: ["usucha", "latte"],
    grams_per_serving: 2,
    sourcing: "Single origin, single cultivar",
    harvest: "First harvest",
    milling: "Machine-milled to 10–15 µm",
  },
  variants: [
    { id: "tin", title: "30g Refillable Tin", metadata: { format: "tin", net_grams: 30, servings: 15, packaging: "A steel tin." } },
    { id: "sticks", title: "12 Sticks", metadata: { format: "sticks", net_grams: 24, servings: 12, packaging: "Paper sticks." } },
  ],
} as unknown as HttpTypes.StoreProduct

function SelectSticks() {
  const { setVariantId } = useSelectedVariant()
  return <button onClick={() => setVariantId("sticks")}>Select sticks</button>
}

const sections = () =>
  screen.getAllByRole("heading").map((heading) => heading.textContent)

describe("product details accordions", () => {
  it("opens About for tea and updates Details when the selected format changes", async () => {
    const user = userEvent.setup()
    render(
      <SelectedVariantProvider initialVariantId="tin">
        <SelectSticks />
        <ProductTabs product={matcha} />
      </SelectedVariantProvider>
    )

    expect(sections()).toEqual(["About", "Details", "How to prepare", "Shipping & returns"])
    expect(screen.getByRole("button", { name: "About" })).toHaveAttribute("aria-expanded", "true")
    expect(screen.getByText(/Steamed edamame/)).toBeVisible()
    expect(screen.getByText(/Usucha \(thin tea\) · Lattes/)).toBeVisible()

    const detailsButton = screen.getByRole("button", { name: "Details" })
    expect(detailsButton).toHaveAttribute("aria-expanded", "false")
    await user.click(detailsButton)
    expect(detailsButton).toHaveAttribute("aria-expanded", "true")
    const details = within(screen.getByRole("region", { name: "Details" }))
    expect(details.getByText("30g Refillable Tin")).toBeVisible()
    expect(details.getByText("30 g")).toBeVisible()
    expect(details.getByText("15")).toBeVisible()
    expect(details.getByText("A steel tin.")).toBeVisible()
    expect(details.getByText(/six weeks of opening/)).toBeVisible()
    expect(details.getByText("Green tea powder")).toBeVisible()
    expect(details.getByText("Single origin, single cultivar")).toBeVisible()
    expect(details.getByText("First harvest")).toBeVisible()
    expect(details.getByText("Machine-milled to 10–15 µm")).toBeVisible()

    await user.click(screen.getByRole("button", { name: "Select sticks" }))
    expect(details.getByText("12 Sticks")).toBeVisible()
    expect(details.getByText("24 g")).toBeVisible()
    expect(details.getByText("12")).toBeVisible()
    expect(details.queryByText("30 g")).not.toBeInTheDocument()
    expect(details.getByText("Paper sticks.")).toBeVisible()
    expect(details.queryByText("A steel tin.")).not.toBeInTheDocument()
    expect(details.getByText(/Use each stick as soon/)).toBeVisible()
    expect(details.queryByText(/six weeks of opening/)).not.toBeInTheDocument()
  })

  it("uses roasted ingredients and the three hojicha latte steps", async () => {
    const user = userEvent.setup()
    render(<ProductTabs product={{
      ...matcha,
      handle: "roasted-hojicha",
      metadata: { ...matcha.metadata, kind: "hojicha", use: ["latte"] },
    }} />)

    await user.click(screen.getByRole("button", { name: "Details" }))
    expect(screen.getByText("Roasted green tea powder")).toBeVisible()
    await user.click(screen.getByRole("button", { name: "How to prepare" }))
    const preparation = within(screen.getByRole("region", { name: "How to prepare" }))
    expect(preparation.getByText("Make a paste.")).toBeVisible()
    expect(preparation.getByText("Add milk.")).toBeVisible()
    expect(preparation.getByRole("link")).toHaveAttribute("href", "/us/brew")
  })

  it("shows only the teaware sections with contents and care", async () => {
    const user = userEvent.setup()
    render(<ProductTabs product={{
      handle: "bamboo-whisk",
      subtitle: "Replacement chasen",
      metadata: {
        kind: "teaware",
        contents: ["Bamboo whisk (chasen)"],
        care: "Rinse and air dry.",
      },
    } as unknown as HttpTypes.StoreProduct} />)

    expect(sections()).toEqual(["About", "What's included", "Care", "Shipping & returns"])
    expect(screen.getByText("Replacement chasen")).toBeVisible()
    await user.click(screen.getByRole("button", { name: "What's included" }))
    expect(screen.getByText("Bamboo whisk (chasen)")).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Care" }))
    expect(screen.getByText("Rinse and air dry.")).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Shipping & returns" }))
    expect(screen.getByText(/Unused teaware/)).toBeVisible()
  })
})
