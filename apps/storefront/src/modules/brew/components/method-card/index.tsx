import { methodPath, type PrepMethod } from "@lib/preparation"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"

import { TEMPERATURE_LABELS } from "./labels"

/** Image card linking to a method's guide page. */
export default function MethodCard({ method }: { method: PrepMethod }) {
  return (
    <LocalizedClientLink
      href={methodPath(method.id)}
      className="group flex h-full flex-col"
    >
      <div className="relative aspect-[4/5] w-full bg-paper-deep">
        <Image
          src={method.illustration.src}
          alt={method.illustration.alt}
          fill
          sizes="(min-width: 1440px) 20vw, (min-width: 1024px) 33vw, 100vw"
          className="object-cover"
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 pt-4">
        <span className="label-eyebrow">{TEMPERATURE_LABELS[method.temperature]}</span>
        <h3 className="editorial-heading group-hover:underline group-hover:underline-offset-4 text-storefront-mobile-heading">
          {method.name}
        </h3>
        <p className="label-eyebrow">
          {method.gloss}
        </p>
        <p className="text-sm leading-relaxed text-ink-soft">{method.summary}</p>
        <p className="mt-auto pt-2 text-ink text-storefront-small">
          Best with: {method.bestWith}
        </p>
      </div>
    </LocalizedClientLink>
  )
}
