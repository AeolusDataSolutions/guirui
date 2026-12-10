"use client"

import { useEffect, useRef } from "react"
import Image from "next/image"

import { scrollProgress } from "@lib/util/scroll-progress"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const LAYERS = ["shadow", "body", "refill", "lid", "front", "cap"] as const

export type RefillLink = {
  handle: string
  title: string
  href: string
}

/**
 * Compact scroll-driven tin unfold on the homepage. Reuses the cached
 * matte-white tin layers while keeping the full part breakdown on tea PDPs.
 */
export default function TinUnfold({ refillLinks }: { refillLinks: RefillLink[] }) {
  const trackRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const track = trackRef.current
    if (!track || (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false)) {
      return
    }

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
    <div
      data-testid="lineup-refills"
      className="tin-reveal tin-unfold-compact grid gap-x-6 pt-6 small:grid-cols-12 small:pt-0"
    >
      <div className="tin-reveal-text flex max-w-[400px] flex-col justify-center gap-4 small:col-span-5 small:col-start-2">
        <h3 className="editorial-heading text-storefront-mobile-heading small:text-storefront-section">
          Keep the tin, refill the tea
        </h3>
        <p className="text-storefront-body text-ink-soft">
          Every tin is made to stay on your counter. When it runs low, drop in a
          30 g refill. The cartridge is all metal and goes in the recycling once
          it’s empty, and a refill costs less than a new tin.
        </p>
        {refillLinks.length > 0 && (
          <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2">
            {refillLinks.map(({ handle, title, href }) => (
              <LocalizedClientLink
                key={handle}
                href={href}
                className="text-storefront-small underline underline-offset-4 hover:text-matcha"
              >
                Shop {title} refill
              </LocalizedClientLink>
            ))}
          </div>
        )}
      </div>

      <div ref={trackRef} className="tin-reveal-track small:col-span-5 small:col-start-7">
        <div className="tin-reveal-stage">
          <div
            role="img"
            aria-label="The matte-white Guirui tin unfolding: cap, inner lid, foil-sealed refill and engraved body"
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
    </div>
  )
}
