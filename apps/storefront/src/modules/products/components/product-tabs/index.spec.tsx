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
    milling: "10–15 µm",
  },
  variants: [
    { id: "tin", title: "30g Refillable Tin", metadata: { format: "tin", net_grams: 30, servings: 15, packaging: "A steel tin." } },
    { id: "refill", title: "30g Refill", metadata: { format: "refill", net_grams: 30, servings: 15, packaging: "A metal cartridge." } },
  ],
} as unknown as HttpTypes.StoreProduct

function SelectRefill() {
  const { setVariantId } = useSelectedVariant()
  return <button onClick={() => setVariantId("refill")}>Select refill</button>
}

const sections = () =>
  screen.getAllByRole("heading").map((heading) => heading.textContent)

describe("product details accordions", () => {
  it("opens About for tea and updates Details when the selected format changes", async () => {
    const user = userEvent.setup()
    render(
      <SelectedVariantProvider initialVariantId="tin">
        <SelectRefill />
        <ProductTabs product={matcha} />
      </SelectedVariantProvider>
    )

    expect(sections()).toEqual(["About", "Details", "How to prepare", "Materials & recycling", "Shipping & returns"])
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
    expect(details.getByText("10–15 µm")).toBeVisible()

    await user.click(screen.getByRole("button", { name: "Select refill" }))
    expect(details.getByText("30g Refill")).toBeVisible()
    expect(details.getByText("A metal cartridge.")).toBeVisible()
    expect(details.queryByText("A steel tin.")).not.toBeInTheDocument()
    expect(details.getByText(/six weeks of opening/)).toBeVisible()
  })

  it("lists each tea packaging part with its material in Materials & recycling", async () => {
    const user = userEvent.setup()
    render(<ProductTabs product={matcha} />)

    await user.click(screen.getByRole("button", { name: "Materials & recycling" }))
    const materials = within(screen.getByRole("region", { name: "Materials & recycling" }))
    expect(materials.getByText("Refillable tin")).toBeVisible()
    expect(materials.getByText("30 g refill cartridge")).toBeVisible()
    expect(materials.getByText("Shipping box and insert")).toBeVisible()
    expect(materials.getByText(/Stainless steel\./)).toBeVisible()
    expect(materials.getByText(/check your local program/)).toBeVisible()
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
    const care = within(screen.getByRole("region", { name: "Care" }))
    expect(care.getByRole("link", { name: "How to care for a handmade ceramic chawan" })).toHaveAttribute(
      "href",
      "/us/journal/how-to-care-for-ceramic-chawan"
    )
    expect(care.getByRole("link", { name: "How to prepare, clean and maintain a bamboo matcha whisk" })).toHaveAttribute(
      "href",
      "/us/journal/how-to-clean-and-maintain-a-matcha-whisk"
    )
    expect(care.getByRole("link", { name: "When to replace your matcha whisk" })).toHaveAttribute(
      "href",
      "/us/journal/when-to-replace-a-matcha-whisk"
    )
    expect(care.getByRole("link", { name: "Explore the tools guide" })).toHaveAttribute("href", "/us/brew/tools")
    await user.click(screen.getByRole("button", { name: "Shipping & returns" }))
    expect(screen.getByText(/Unused teaware/)).toBeVisible()
  })
})
