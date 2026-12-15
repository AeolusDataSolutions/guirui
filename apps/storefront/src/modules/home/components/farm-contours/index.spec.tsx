import { readFileSync } from "node:fs"
import { render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import TinUnfold from "../tin-unfold"
import FarmContours from "./index"
import { readContours, unwrap } from "./projection"

const source = readFileSync("public/images/guirui/fanjing-landscape.svg", "utf8")

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function WithTin() {
  return (
    <>
      <TinUnfold refillLinks={[]} />
      <FarmContours />
    </>
  )
}

describe("FarmContours", () => {
  it("presents both landmarks and the source without requiring motion", () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(source)))
    vi.stubGlobal("matchMedia", () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    render(<WithTin />)
    const figure = screen.getByRole("figure")
    expect(figure).toHaveTextContent("Guirui tea garden")
    expect(screen.getByText("Fanjing Mountain Summit")).toBeInTheDocument()
    expect(figure).not.toHaveTextContent(/Guangdongping|Red Clouds/)
    expect(figure.closest("section")?.querySelector("h2")).toBeNull()
    expect(screen.getByRole("region", { name: /engraved on the tin/ }))
      .toHaveAttribute("id", "home-contours")
    expect(figure).toHaveTextContent("Copernicus WorldDEM-30")
    expect(figure.querySelector('[style*="--markers"]')).toBeNull()
    expect(figure.querySelector('[aria-hidden="true"]')).not.toHaveAttribute(
      "style"
    )
  })

  it("keeps the engraved tin and static map if the contour source fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")))
    const { container } = render(<WithTin />)
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledOnce()
    })
    expect(container.querySelector("svg[data-live]")).toBeNull()
  })

  it("keeps the complete map when no refills are available", () => {
    render(<FarmContours />)
    expect(screen.getByRole("figure").querySelector("[aria-hidden]")).not
      .toHaveAttribute("style")
  })

  it("keeps the original tin untouched and reveals terrain only after opening", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(source)))
    vi.stubGlobal("innerHeight", 800)
    let bottom = 900
    let stageHeight = 800
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        if (this.classList.contains("tin-reveal-track")) {
          return new DOMRect(600, bottom - 1360, 400, 1360)
        }
        if (this.classList.contains("tin-reveal-stage")) {
          return new DOMRect(600, Math.min(0, bottom - stageHeight), 400, stageHeight)
        }
        if (this.classList.contains("tin-reveal-parts")) {
          return new DOMRect(700, bottom - 600, 200, 472)
        }
        const extra = parseFloat(this.style.getPropertyValue("--extra-scroll")) || 0
        return new DOMRect(0, bottom + 200 + extra, 1080, 400)
      }
    )
    let tick: FrameRequestCallback
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      tick = callback
      return 1
    })
    render(<WithTin />)
    const map = screen.getByRole("figure").firstElementChild as HTMLElement
    const artwork = map.firstElementChild as HTMLElement
    const scrollTo = (trackBottom: number) => {
      bottom = trackBottom
      window.dispatchEvent(new Event("scroll"))
      tick(0)
    }

    const parts = document.querySelector<HTMLElement>(".tin-reveal-parts")!
    await waitFor(() => expect(artwork).toHaveAttribute("data-live"))
    const path = artwork.querySelector("path[stroke]")!
    expect(artwork.style.visibility).toBe("hidden")
    scrollTo(800)
    expect(artwork.style.visibility).toBe("hidden")
    expect(path.getAttribute("d")).toBeNull()

    const points = readContours(source)
    const wrapped = unwrap(points, 20, 0)
    scrollTo(740)
    expect(artwork.style.visibility).toBe("")
    expect(artwork.style.clipPath).toBe("")
    expect(map.style.getPropertyValue("--extra-scroll")).toBe("160px")
    expect(map.style.getPropertyValue("--offset")).toBe("translate(260px, -745px)")
    expect(path.getAttribute("d")).toBe(wrapped)
    expect(Number(artwork.style.opacity)).toBeCloseTo(0.45)
    expect(Number(parts.style.opacity)).toBeCloseTo(0.5)
    scrollTo(680)
    expect(path.getAttribute("d")).toBe(wrapped)
    expect(parts.style.opacity).toBe("0")
    expect(artwork.style.opacity).toBe("0.9")
    scrollTo(420)
    expect(path.getAttribute("d")).not.toBe(wrapped)
    expect(parts.style.opacity).toBe("0")
    expect(artwork.style.opacity).toBe("0.9")
    // The artwork travels up without dipping towards the offscreen figure.
    let lastCenter = 800
    for (let distance = 40; distance <= 960; distance += 40) {
      scrollTo(800 - distance)
      const offset = map.style.getPropertyValue("--offset").split(", ")[1]
      const center = map.getBoundingClientRect().top + 200 + parseFloat(offset)
      expect(center).toBeLessThanOrEqual(lastCenter)
      expect(center).toBeGreaterThanOrEqual(400)
      lastCenter = center
    }
    expect(lastCenter).toBe(400)
    expect(path.getAttribute("d")).toBe(unwrap(points, 20, 1))
    expect(map.style.getPropertyValue("--markers")).toBe("1")
    scrollTo(740)
    expect(path.getAttribute("d")).toBe(wrapped)
    expect(Number(parts.style.opacity)).toBeCloseTo(0.5)
    scrollTo(900)
    expect(artwork.style.visibility).toBe("hidden")
    expect(parts.style.opacity).toBe("")

    stageHeight = 730
    scrollTo(750)
    expect(artwork.style.visibility).toBe("hidden")
    expect(parts.style.opacity).toBe("")
    scrollTo(720)
    expect(artwork.style.visibility).toBe("")
    expect(path.getAttribute("d")).toBe(wrapped)
  })
})
