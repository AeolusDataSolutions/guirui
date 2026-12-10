"use client"

import { useEffect, useRef } from "react"
import Image from "next/image"

import { scrollProgress } from "@lib/util/scroll-progress"

// Rendered from the approved matte-white Blender model. Every layer shares one canvas,
// with each part in its closed position; globals.css slides them apart (.tin-reveal).
const LAYERS = ["shadow", "body", "refill", "lid", "front", "cap"] as const

const PARTS = [
  { name: "Cap", text: "Slips down over the collar.", top: "9.5%" },
  { name: "Inner lid", text: "Closes the tin underneath the cap.", top: "27%" },
  { name: "Sealed refill", text: "Aluminium can, with 30 g of tea under a foil seal.", top: "49%" },
  { name: "Tin", text: "Matte-white stainless steel with laser-etched Fanjing contours.", top: "82%" },
]

function PartNames({ className, placed = false }: { className: string; placed?: boolean }) {
  return (
    <dl className={className}>
      {PARTS.map(({ name, text, top }) => (
        <div key={name} style={placed ? { top } : undefined}>
          <dt className="text-ink">{name}</dt>
          <dd className="text-ink-muted">{text}</dd>
        </div>
      ))}
    </dl>
  )
}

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
            A tin you keep
          </h2>
          <p className="text-storefront-body text-ink-muted">
            The matte-white stainless steel tin holds a replaceable sealed refill.
            Each tin ships in a cardboard box with a cardboard insert.
          </p>
        </div>
        <PartNames className="hidden gap-y-4 text-storefront-small small:grid" />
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
          {/* Below desktop, each name sits beside its part and appears as the tin opens. */}
          <PartNames placed className="tin-reveal-names text-storefront-small small:hidden" />
        </div>
      </div>
      <PartNames className="tin-reveal-names-inline hidden gap-y-3 text-storefront-small" />
    </section>
  )
}
