import { updateRegion } from "@lib/data/cart"
import { updateLocale } from "@lib/data/locale-actions"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import SideMenu from "./index"

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }))

vi.mock("@lib/data/cart", () => ({ updateRegion: vi.fn() }))
vi.mock("@lib/data/locale-actions", () => ({ updateLocale: vi.fn() }))
vi.mock("next/navigation", () => ({
  useParams: () => ({ countryCode: "us" }),
  usePathname: () => "/us/store",
  useRouter: () => ({ refresh }),
}))

async function openMenu() {
  const user = userEvent.setup()
  render(
    <SideMenu
      regions={[
        {
          id: "reg_1",
          name: "North America",
          currency_code: "usd",
          countries: [
            { id: "ca", iso_2: "ca", display_name: "Canada" },
            { id: "mx", iso_2: "mx", display_name: "Mexico" },
            { id: "us", iso_2: "us", display_name: "United States" },
          ],
        },
      ]}
      locales={[
        { code: "en", name: "English" },
        { code: "fr", name: "French" },
      ]}
      currentLocale="en"
    />
  )
  await user.click(screen.getByRole("button", { name: "Open menu" }))
  return user
}

describe("side menu pickers", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(updateLocale).mockResolvedValue("fr")
    vi.stubGlobal("ResizeObserver", class {
      observe() {}
      unobserve() {}
      disconnect() {}
    })
  })

  afterEach(() => vi.unstubAllGlobals())

  it.each([
    { picker: "country", name: /Shipping to:\s*United States/, selected: "United States" },
    { picker: "language", name: /Language:\s*English/, selected: "English" },
  ])("opens the $picker picker by click and restores focus on Escape", async ({
    name,
    selected,
  }) => {
    const user = await openMenu()
    const button = screen.getByRole("button", { name })
    await user.hover(button)
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument()

    await user.click(button)
    const options = screen.getByRole("listbox")
    expect(button).toHaveAttribute("aria-expanded", "true")
    expect(within(options).getByRole("option", { name: selected, selected: true })).toBeVisible()
    await waitFor(() => expect(options).toHaveFocus())

    await user.keyboard("{Escape}")
    expect(button).toHaveAttribute("aria-expanded", "false")
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Close menu" })).toBeVisible()
    await waitFor(() => expect(button).toHaveFocus())
  })

  it("changes the shipping country with Enter, arrows and typeahead", async () => {
    const user = await openMenu()
    const button = screen.getByRole("button", { name: /Shipping to:\s*United States/ })
    await user.click(button)
    await user.keyboard("{Escape}")
    await waitFor(() => expect(button).toHaveFocus())
    await user.keyboard("{Enter}")
    const options = screen.getByRole("listbox")
    await waitFor(() => expect(options).toHaveFocus())

    await user.keyboard("{ArrowUp}{ArrowUp}")
    const canada = within(options).getByRole("option", { name: "Canada" })
    expect(options).toHaveAttribute("aria-activedescendant", canada.id)
    expect(canada).toHaveAttribute("data-focus")
    await user.keyboard("m")
    expect(options).toHaveAttribute(
      "aria-activedescendant",
      within(options).getByRole("option", { name: "Mexico" }).id
    )
    await user.keyboard("{Enter}")

    expect(updateRegion).toHaveBeenCalledExactlyOnceWith("mx", "/store")
    await waitFor(() => expect(button).toHaveFocus())
  })

  it("changes the language with Space and arrows, then refreshes", async () => {
    const user = await openMenu()
    const localeUpdate = Promise.withResolvers<string>()
    vi.mocked(updateLocale).mockReturnValueOnce(localeUpdate.promise)
    const button = screen.getByRole("button", { name: /Language:\s*English/ })
    button.focus()
    await user.keyboard(" ")
    const options = screen.getByRole("listbox")
    await waitFor(() => expect(options).toHaveFocus())
    await user.keyboard("{ArrowDown}{Enter}")

    expect(updateLocale).toHaveBeenCalledExactlyOnceWith("fr")
    expect(button).toHaveAttribute("aria-busy", "true")
    await waitFor(() => expect(button).toHaveFocus())
    await user.keyboard("{Enter}")
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument()
    localeUpdate.resolve("fr")
    await waitFor(() => expect(refresh).toHaveBeenCalledOnce())
    expect(button).toHaveFocus()
  })

  it("opens the language picker and lets the user choose Default by touch", async () => {
    const user = await openMenu()
    const button = screen.getByRole("button", { name: /Language:\s*English/ })
    await user.pointer({ keys: "[TouchA]", target: button })

    const options = screen.getByRole("listbox")
    const defaultOption = within(options).getByRole("option", { name: "Default" })
    await user.pointer({ keys: "[TouchA]", target: defaultOption })

    expect(updateLocale).toHaveBeenCalledExactlyOnceWith("")
    expect(button).toHaveAttribute("aria-expanded", "false")
    await waitFor(() => expect(button).toHaveFocus())
  })
})
