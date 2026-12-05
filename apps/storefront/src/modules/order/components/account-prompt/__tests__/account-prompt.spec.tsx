import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import AccountPrompt from "../index"
import LoginPage from "../../../../../app/[countryCode]/(main)/account/@login/page"
import {
  buildRegisterPrefillFromOrder,
  REGISTER_PREFILL_STORAGE_KEY,
  REGISTER_PREFILL_TTL_MS,
} from "@lib/util/register-prefill"

const navigation = vi.hoisted(() => ({ countryCode: "us" }))
vi.mock("server-only", () => ({}))
vi.mock("next/navigation", () => ({
  useParams: () => ({ countryCode: navigation.countryCode }),
}))
vi.mock("@lib/data/customer", () => ({
  signup: vi.fn(),
  login: vi.fn(),
}))

describe("guest account prompt", () => {
  beforeEach(() => {
    window.sessionStorage.clear()
  })

  it.each(["us", "ca"])("links guests in %s directly to registration", (country) => {
    navigation.countryCode = country
    render(<AccountPrompt guest />)
    expect(screen.getByTestId("account-prompt-link")).toHaveAttribute(
      "href",
      `/${country}/account?view=register`
    )
  })

  it("does not display the prompt for a signed-in customer", () => {
    render(<AccountPrompt guest={false} />)
    expect(screen.queryByTestId("account-prompt")).not.toBeInTheDocument()
  })

  it("opens registration and lets an existing member sign in", async () => {
    const user = userEvent.setup()
    render(await LoginPage({ searchParams: Promise.resolve({ view: "register" }) }))
    expect(screen.getByTestId("register-page")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Sign in" }))
    expect(screen.getByTestId("login-page")).toBeInTheDocument()
  })

  it("defaults to sign-in and updates on same-route navigation", async () => {
    const { rerender } = render(await LoginPage({ searchParams: Promise.resolve({}) }))
    expect(screen.getByTestId("login-page")).toBeInTheDocument()
    rerender(await LoginPage({ searchParams: Promise.resolve({ view: "register" }) }))
    expect(screen.getByTestId("register-page")).toBeInTheDocument()
  })

  it("passes guest order info to registration and login email without leaking PII in the URL", async () => {
    const user = userEvent.setup()
    navigation.countryCode = "us"

    const prefill = buildRegisterPrefillFromOrder({
      email: "aya@example.com",
      shipping_address: {
        first_name: "Aya",
        last_name: "Liang",
        phone: "7789900686",
        address_1: "1209 Mountain Road Place Northeast",
        address_2: "Suite 4",
        city: "Albuquerque",
        province: "NM",
        postal_code: "87110",
        country_code: "US",
      } as never,
      billing_address: null,
    })

    const { unmount } = render(<AccountPrompt guest prefill={prefill} />)
    const link = screen.getByTestId("account-prompt-link")
    expect(link).toHaveAttribute("href", "/us/account?view=register")
    link.addEventListener("click", (event) => event.preventDefault())
    await user.click(link)
    unmount()

    render(await LoginPage({ searchParams: Promise.resolve({ view: "register" }) }))

    expect(screen.getByTestId("first-name-input")).toHaveValue("Aya")
    expect(screen.getByTestId("last-name-input")).toHaveValue("Liang")
    expect(screen.getByTestId("email-input")).toHaveValue("aya@example.com")
    expect(screen.getByTestId("phone-input")).toHaveValue("7789900686")
    expect(screen.getByTestId("password-input")).toHaveFocus()

    const form = screen.getByTestId("register-page").querySelector("form")
    expect(form?.querySelector<HTMLInputElement>('input[name="address_1"]')?.value).toBe(
      "1209 Mountain Road Place Northeast"
    )
    expect(form?.querySelector<HTMLInputElement>('input[name="address_2"]')?.value).toBe(
      "Suite 4"
    )
    expect(form?.querySelector<HTMLInputElement>('input[name="address_city"]')?.value).toBe(
      "Albuquerque"
    )
    expect(
      form?.querySelector<HTMLInputElement>('input[name="address_country_code"]')?.value
    ).toBe("us")

    await user.click(screen.getByRole("button", { name: "Sign in" }))
    expect(screen.getByTestId("login-page")).toBeInTheDocument()
    expect(screen.getByTestId("email-input")).toHaveValue("aya@example.com")
  })

  it("ignores and clears expired register prefill", async () => {
    window.sessionStorage.setItem(
      REGISTER_PREFILL_STORAGE_KEY,
      JSON.stringify({
        first_name: "Aya",
        last_name: "Liang",
        email: "aya@example.com",
        savedAt: Date.now() - REGISTER_PREFILL_TTL_MS - 1000,
      })
    )

    render(await LoginPage({ searchParams: Promise.resolve({ view: "register" }) }))

    expect(screen.getByTestId("first-name-input")).toHaveValue("")
    expect(screen.getByTestId("email-input")).toHaveValue("")
    expect(window.sessionStorage.getItem(REGISTER_PREFILL_STORAGE_KEY)).toBeNull()
  })

  it("falls back to billing address for name/phone and returns null when empty", () => {
    expect(
      buildRegisterPrefillFromOrder({
        email: null,
        shipping_address: null,
        billing_address: null,
      })
    ).toBeNull()

    expect(
      buildRegisterPrefillFromOrder({
        email: "guest@example.com",
        shipping_address: {
          address_1: "100 Example Ave",
          city: "Vancouver",
          country_code: "CA",
        } as never,
        billing_address: {
          first_name: "Shichuan",
          last_name: "Liang",
          phone: "555-0100",
        } as never,
      })
    ).toEqual({
      first_name: "Shichuan",
      last_name: "Liang",
      email: "guest@example.com",
      phone: "555-0100",
      address: {
        address_1: "100 Example Ave",
        city: "Vancouver",
        country_code: "ca",
      },
    })
  })
})
