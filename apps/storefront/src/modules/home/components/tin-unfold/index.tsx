"use client"

import { useEffect, useRef, useState } from "react"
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

  const [loadLayers, setLoadLayers] = useState(false)

  useEffect(() => {
    const track = trackRef.current
    if (!track || !window.IntersectionObserver) {
      setLoadLayers(true)
      return
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setLoadLayers(true)
      observer.disconnect()
    }, { rootMargin: "450px" })
    observer.observe(track)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)")
    let frame = 0
    const update = () => {
      frame = 0
      if (motion?.matches) {
        track.style.removeProperty("--tin-open")
        return
      }
      const { top, height } = track.getBoundingClientRect()
      track.style.setProperty(
        "--tin-open",
        scrollProgress(top, height, window.innerHeight).toFixed(4)
      )
    }
    const schedule = () => {
      if (!motion?.matches) frame ||= requestAnimationFrame(update)
    }

    update()
    motion?.addEventListener("change", update)
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    return () => {
      cancelAnimationFrame(frame)
      motion?.removeEventListener("change", update)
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
          Reduce, Reuse and Recycle
        </h3>
        <p className="text-storefront-body text-ink-soft">
          We design our tin with reusability in mind to reduce waste and carbon
          footprint. When it runs low, drop in a refill.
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
            {loadLayers && LAYERS.map((layer) => (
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
