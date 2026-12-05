"use client"

import { useEffect, useRef } from "react"
import Image from "next/image"

import { TIN_UNFOLD_FRAME_COUNT, tinUnfoldFrameUrl } from "@lib/tin-unfold-frames"
import { scrollProgress } from "@lib/util/scroll-progress"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const LAYERS = ["shadow", "body", "refill", "lid", "front", "cap"] as const

const PARTS = [
  { name: "Cap", text: "Slips down over the collar.", top: "9.5%" },
  { name: "Inner lid", text: "Closes the tin underneath the cap.", top: "27%" },
  { name: "Sealed refill", text: "Aluminium, with 30 g of tea under a foil seal.", top: "49%" },
  { name: "Tin", text: "Matte-white stainless steel with laser-etched Fanjing contours.", top: "82%" },
]

export type RefillLink = {
  handle: string
  title: string
  href: string
}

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

function drawNearestFrame(
  canvas: HTMLCanvasElement,
  loaded: (HTMLImageElement | null)[],
  targetIndex: number
) {
  const ctx = canvas.getContext("2d")
  if (!ctx) return

  let img = loaded[targetIndex]
  if (!img) {
    for (let offset = 1; offset < loaded.length; offset++) {
      img = loaded[targetIndex - offset] || loaded[targetIndex + offset] || null
      if (img) break
    }
  }
  if (!img) return

  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
}

/**
 * Scroll-driven tin unfold on the homepage. Scrubs pre-rendered 3D rotated
 * frames on a canvas when generated, or falls back to the 6-layer unfold.
 */
export default function TinUnfold({
  refillLinks,
  frameCount = TIN_UNFOLD_FRAME_COUNT,
}: {
  refillLinks: RefillLink[]
  frameCount?: number
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const loadedRef = useRef<(HTMLImageElement | null)[]>([])
  const activeIndexRef = useRef(0)

  useEffect(() => {
    const track = trackRef.current
    if (!track) return

    const reducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
    if (reducedMotion) {
      if (frameCount > 0) {
        activeIndexRef.current = frameCount - 1
        if (canvasRef.current) {
          drawNearestFrame(canvasRef.current, loadedRef.current, frameCount - 1)
        }
      }
      return
    }

    let frame = 0
    const update = () => {
      frame = 0
      const { top, height } = track.getBoundingClientRect()
      const progress = scrollProgress(top, height, window.innerHeight)
      track.style.setProperty("--tin-open", progress.toFixed(4))

      if (frameCount > 0 && canvasRef.current) {
        const index = Math.min(
          frameCount - 1,
          Math.max(0, Math.round(progress * (frameCount - 1)))
        )
        if (index !== activeIndexRef.current) {
          activeIndexRef.current = index
          drawNearestFrame(canvasRef.current, loadedRef.current, index)
        }
      }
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
  }, [frameCount])

  useEffect(() => {
    if (frameCount <= 0) return
    const track = trackRef.current
    if (!track) return

    let started = false
    const loaded: (HTMLImageElement | null)[] = Array.from({ length: frameCount }, () => null)
    loadedRef.current = loaded

    const preload = () => {
      if (started) return
      started = true
      for (let i = 0; i < frameCount; i++) {
        const img = new window.Image()
        img.decoding = "async"
        img.onload = () => {
          loaded[i] = img
          if (i === activeIndexRef.current && canvasRef.current) {
            drawNearestFrame(canvasRef.current, loaded, i)
          }
        }
        img.src = tinUnfoldFrameUrl(i)
      }
    }

    if (typeof IntersectionObserver === "undefined") {
      preload()
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          preload()
          observer.disconnect()
        }
      },
      { rootMargin: "400px 0px" }
    )
    observer.observe(track)
    return () => observer.disconnect()
  }, [frameCount])

  return (
    <div
      data-testid="lineup-refills"
      className="tin-reveal grid gap-x-6 pt-12 small:grid-cols-12 small:pt-0"
    >
      <div className="tin-reveal-text flex max-w-[400px] flex-col justify-center gap-6 small:col-span-5 small:gap-8">
        <div className="flex flex-col gap-3">
          <h3 className="editorial-heading text-storefront-mobile-heading">
            Keep the tin, refill the tea
          </h3>
          <p className="text-storefront-body text-ink-soft">
            Every tin is made to stay on your counter. When it runs low, drop in
            a foil-sealed 30 g refill cartridge — fresher tea, less waste, and
            less than a new tin.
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
        <PartNames className="hidden gap-y-4 text-storefront-small small:grid" />
      </div>

      <div ref={trackRef} className="tin-reveal-track small:col-span-5 small:col-start-7">
        <div className="tin-reveal-stage">
          <div
            role="img"
            aria-label="The matte-white Guirui tin unfolding: cap, inner lid, foil-sealed refill and engraved body"
            className="tin-reveal-parts"
          >
            {frameCount > 0 ? (
              <canvas
                ref={canvasRef}
                width={600}
                height={1416}
                className="h-full w-full object-contain"
                aria-hidden="true"
              />
            ) : (
              LAYERS.map((layer) => (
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
              ))
            )}
          </div>
          <PartNames placed className="tin-reveal-names text-storefront-small small:hidden" />
        </div>
      </div>

      <PartNames className="tin-reveal-names-inline hidden gap-y-3 text-storefront-small" />
    </div>
  )
}
