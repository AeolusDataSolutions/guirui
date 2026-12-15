"use client"

import { useEffect, useRef } from "react"
import { readContours, unwrap } from "./projection"
import styles from "./farm-contours.module.css"

const ease = (value: number) => {
  const t = Math.max(0, Math.min(1, value))
  return t * t * (3 - 2 * t)
}

const garden = { left: "20.64%", top: "73.18%" }
const summit = { left: "75%", top: "55%" }

export default function FarmContours() {
  const map = useRef<HTMLDivElement>(null)
  const artwork = useRef<SVGSVGElement>(null)
  const lines = useRef<SVGPathElement>(null)

  useEffect(() => {
    const drawing = map.current
    const terrain = artwork.current
    const path = lines.current
    const track = document.querySelector(".tin-unfold-compact .tin-reveal-track")
    const stage = track?.querySelector<HTMLElement>(".tin-reveal-stage")
    const parts = track?.querySelector<HTMLElement>(".tin-reveal-parts")
    // The lineup can legitimately have no available refills and thus no tin.
    if (!drawing || !terrain || !path || !track || !stage || !parts) return
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)")

    const controller = new AbortController()
    let points: ReturnType<typeof readContours> = []
    let frame = 0
    let extra = 0
    let lastWidth = -1
    let lastProgress = -1

    const showMap = () => {
      terrain.removeAttribute("data-live")
      drawing.style.removeProperty("--markers")
      extra = 0
      drawing.style.removeProperty("--extra-scroll")
      drawing.style.removeProperty("--offset")
      terrain.style.removeProperty("opacity")
      parts.style.removeProperty("opacity")
      terrain.style.removeProperty("visibility")
    }

    const update = () => {
      frame = 0
      if (!points.length || motion?.matches) return
      const viewport = window.innerHeight
      const bottom = track.getBoundingClientRect().bottom
      const sticky = stage.getBoundingClientRect()
      const rect = drawing.getBoundingClientRect()
      const tin = parts.getBoundingClientRect()
      if (!rect.width || !tin.width || !sticky.height) return

      // The mobile stage uses 100svh, which can be shorter than innerHeight.
      // Keep the engraving baked into the tin until the stage itself releases.
      const release = Math.min(viewport, sticky.height)
      // Add only the distance missing from the natural layout. At the end
      // the figure's real centre meets the animated centre, ready to scroll on.
      const target = viewport / 2
      const naturalCenter = rect.top + rect.height / 2 - extra
      const naturalTravel = release - bottom + naturalCenter - target
      const travel = Math.max(1.2 * viewport, naturalTravel)
      const space = Math.round(travel - naturalTravel)
      if (space !== extra) {
        drawing.style.setProperty("--extra-scroll", `${space}px`)
        extra = space
      }
      terrain.setAttribute("data-live", "")
      if (bottom >= release || sticky.bottom < bottom - 0.5) {
        terrain.style.visibility = "hidden"
        parts.style.removeProperty("opacity")
        drawing.style.setProperty("--markers", "0")
        return
      }

      const distance = release - bottom
      const handoff = 0.15 * release
      const fade = ease(distance / handoff)
      const progress = ease((distance - handoff) / (travel - handoff))
      const width = (108 * tin.width) / rect.width
      const x = tin.left + tin.width / 2 - (rect.left + rect.width / 2)
      const engraving = tin.top + tin.height * (1660 / 1888)
      const center = naturalCenter + extra
      // Follow the tin during the fade, then move from the last registered
      // position towards mid-screen, independent of the offscreen figure.
      const origin = engraving + Math.max(0, distance - handoff)
      const y = progress === 1 ? 0 : origin + (target - origin) * progress - center

      // Hold the exact cylindrical projection on the original artwork until
      // the tin has faded, then unwrap the same strokes into the flat figure.
      if (width !== lastWidth || progress !== lastProgress) {
        path.setAttribute("d", unwrap(points, width, progress))
        lastWidth = width
        lastProgress = progress
      }
      terrain.style.removeProperty("visibility")
      drawing.style.setProperty(
        "--offset",
        `translate(${x * (1 - progress)}px, ${y}px)`
      )
      terrain.style.opacity = String(0.9 * fade)
      parts.style.opacity = String(1 - fade)
      const flatStroke = Math.min(2.75, Math.max(0.9, rect.width * 0.0013))
      path.style.strokeWidth = String(0.68 + progress * (flatStroke - 0.68))
      drawing.style.setProperty("--markers", String(ease((progress - 0.97) / 0.03)))
    }

    // Read only geometry from the local export. The static map remains
    // available if the request fails, JS is disabled or motion is reduced.
    fetch("/images/guirui/fanjing-landscape.svg?v=engraving-2", { signal: controller.signal })
      .then((response) => response.text())
      .then((source) => {
        if (controller.signal.aborted) return
        points = readContours(source)
        if (!points.length) throw new Error("Missing contour geometry")
        update()
      })
      .catch(() => {
        if (controller.signal.aborted) return
        showMap()
      })

    const schedule = () => {
      if (!motion?.matches) frame ||= requestAnimationFrame(update)
    }
    const reset = () => {
      cancelAnimationFrame(frame)
      frame = 0
      if (motion?.matches) showMap()
      else update()
    }
    motion?.addEventListener("change", reset)
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    return () => {
      controller.abort()
      parts.style.removeProperty("opacity")
      cancelAnimationFrame(frame)
      motion?.removeEventListener("change", reset)
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
    }
  }, [])

  return (
    <section
      id="home-contours"
      className={styles.story}
      aria-label="The tea garden and Fanjing Mountain contours engraved on the tin"
    >
      <div className="content-container">
        <figure>
          <div ref={map} className={styles.map}>
            <svg
              ref={artwork}
              className={styles.contours}
              aria-hidden="true"
              viewBox="62 4 108 40"
              fill="none"
            >
              <path
                ref={lines}
                stroke="#505c3c"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <div className={styles.garden} style={garden}>
              <span>Guirui tea garden</span>
            </div>
            <div className={styles.summit} style={summit}>
              <span>Fanjing Mountain Summit</span>
            </div>
          </div>
          <figcaption className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-mist pt-3 text-xs text-ink-soft">
            <span className="py-1">Guizhou, China</span>
            <details className="max-w-lg">
              <summary className="cursor-pointer py-1 small:text-right">
                175 m contours · Map source
              </summary>
              <p className="mt-2 leading-relaxed">
                The marker shows the approximate area of the tea garden. Map adapted from Copernicus
                DEM GLO-30, produced using Copernicus WorldDEM-30 © DLR e.V.
                2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided
                under COPERNICUS by the European Union and ESA; all rights reserved.
              </p>
            </details>
          </figcaption>
        </figure>
      </div>
    </section>
  )
}
