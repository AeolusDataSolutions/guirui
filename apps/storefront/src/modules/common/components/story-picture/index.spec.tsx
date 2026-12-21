import { act, render } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import StoryPicture from "./index"

afterEach(() => vi.unstubAllGlobals())

it("waits for proximity and mounts the picture only once", () => {
  let notify!: (entries: { isIntersecting: boolean }[]) => void
  const disconnect = vi.fn()
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: typeof notify) {
      notify = callback
    }
    observe() {}
    disconnect = disconnect
  })

  const { container } = render(
    <StoryPicture>
      <source srcSet="/card.avif" type="image/avif" />
    </StoryPicture>
  )
  act(() => notify([{ isIntersecting: false }]))
  expect(container.querySelector("div > picture")).toBeNull()
  act(() => notify([{ isIntersecting: true }]))
  expect(container.querySelector("div > picture source")).toHaveAttribute("srcset", "/card.avif")
  expect(disconnect).toHaveBeenCalledOnce()
})
