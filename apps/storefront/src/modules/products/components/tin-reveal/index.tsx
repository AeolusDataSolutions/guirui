"use client"

import { useEffect, useRef } from "react"
import Image from "next/image"

import { scrollProgress } from "@lib/util/scroll-progress"

// Rendered from the approved matte-white Blender model. Every layer shares one canvas,
// with each part in its closed position; globals.css slides them apart (.tin-reveal).
const LAYERS = ["shadow", "body", "refill", "lid", "front", "cap"] as const

/** A tin that comes apart as the page scrolls, to show what is inside. */
export default function TinReveal() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const track = ref.current
    if (!track || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

    let frame = 0
    const update = () => {
      frame = 0
      const { top, height } = track.getBoundingClientRect()
      track.style.setProperty(
        "--tin-open",
        scrollProgress(top, height, window.innerHeight).toFixed(4)
      )
    }
    const schedule = () => {
      frame ||= requestAnimationFrame(update)
    }

    update()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
    }
  }, [])

  return (
    <section
      aria-labelledby="tin-heading"
      className="tin-reveal content-container grid gap-x-6 py-12 small:grid-cols-12 small:py-0"
    >
      <div className="tin-reveal-text flex max-w-[400px] flex-col justify-center gap-6 small:col-span-5 small:col-start-2 small:gap-8">
        <div className="flex flex-col gap-3">
          <h2 id="tin-heading" className="editorial-heading text-storefront-mobile-heading">
            Reuse, Replace and Recycle
          </h2>
          <p className="text-storefront-body text-ink-muted">
            All of our packaging, including the tin, is designed to reduce waste.
          </p>
        </div>
      </div>
      <div ref={ref} className="tin-reveal-track small:col-span-5 small:col-start-7">
        <div className="tin-reveal-stage">
          <div
            role="img"
            aria-label="The matte-white Guirui tin taken apart: cap, inner lid, foil-sealed refill and engraved body"
            className="tin-reveal-parts"
          >
            {LAYERS.map((layer) => (
              <Image
                key={layer}
                src={`/images/products/tin-parts/${layer}.webp?finish=matte-white-studio-v2`}
                alt=""
                fill
                loading="lazy"
                sizes="380px"
                className={`tin-reveal-${layer}`}
                draggable={false}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
