import { type PrepStep } from "@lib/preparation"
import PrepSpecs from "@modules/brew/components/prep-specs"
import Image from "next/image"
import ResponsiveImage from "@modules/editorial/responsive-image"

type Variant = "compact" | "illustrated"

const pad = (n: number) => String(n).padStart(2, "0")

/** Numbered preparation steps; compact for product pages, illustrated for the hub. */
export default function PrepSteps({
  steps,
  variant = "compact",
  idPrefix,
}: {
  steps: PrepStep[]
  variant?: Variant
  /** When set, each step gets id `${idPrefix}${n}` so it can be linked to. */
  idPrefix?: string
}) {
  const anchor = (i: number) =>
    idPrefix ? { id: `${idPrefix}${i + 1}` } : {}
  const anchorClass = idPrefix ? " scroll-mt-24 small:scroll-mt-32" : ""

  if (variant === "illustrated") {
    return (
      <ol
        className={`grid grid-cols-1 gap-8 ${
          steps.length === 4 ? "small:grid-cols-4" : "small:grid-cols-3"
        }`}
      >
        {steps.map((step, i) => (
          <li
            key={step.title}
            {...anchor(i)}
            className={`flex flex-col gap-3${anchorClass}`}
          >
            {step.illustration && (
              <div className="relative aspect-square w-full overflow-hidden">
                <ResponsiveImage
                  src={step.illustration.src}
                  mobileSrc={step.illustration.src.startsWith("/images/brew/step-")
                    ? step.illustration.src.replace("/brew/", "/brew/mobile/").replace(".webp", ".avif")
                    : undefined}
                  alt={step.illustration.alt}
                  defer
                  sizes="(min-width: 1024px) 33vw, 100vw"
                  className="object-cover"
                />
              </div>
            )}
            <div className="flex items-baseline gap-3">
              <span className="tabular-nums label-eyebrow">
                {pad(i + 1)}
              </span>
              <span className="label-eyebrow text-ink">{step.title}</span>
            </div>
            <PrepSpecs step={step} />
            <p className="text-sm leading-relaxed text-ink-soft">{step.body}</p>
          </li>
        ))}
      </ol>
    )
  }

  return (
    <ol className="divide-y divide-mist">
      {steps.map((step, i) => (
        <li
          key={step.title}
          {...anchor(i)}
          className={`grid grid-cols-[2rem_minmax(0,1fr)_auto] gap-x-3 py-4${anchorClass}`}
        >
          <span className="tabular-nums label-eyebrow">
            {pad(i + 1)}
          </span>
          <div className="flex flex-col gap-2">
            <span className="label-eyebrow text-ink">{step.title}</span>
            <PrepSpecs step={step} />
            <p className="text-sm leading-relaxed text-ink-soft">{step.body}</p>
          </div>
          {step.illustration && (
            <Image
              src={step.illustration.src}
              alt={step.illustration.alt}
              width={64}
              height={64}
              className="h-16 w-16 object-cover"
            />
          )}
        </li>
      ))}
    </ol>
  )
}
