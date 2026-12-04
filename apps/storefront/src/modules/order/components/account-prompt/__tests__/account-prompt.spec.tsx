import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import AccountPrompt from "../index"
import LoginPage from "../../../../../app/[countryCode]/(main)/account/@login/page"

const navigation = vi.hoisted(() => ({ countryCode: "us" }))
vi.mock("next/navigation", () => ({
  useParams: () => ({ countryCode: navigation.countryCode }),
}))
vi.mock("@lib/data/customer", () => ({
  signup: vi.fn(),
  login: vi.fn(),
}))

describe("guest account prompt", () => {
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
})
