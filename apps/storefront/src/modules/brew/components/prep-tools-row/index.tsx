import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"

/** Teaware needed for this method, with a link to the preparation set. */
export default function PrepToolsRow() {
  return (
    <div className="mt-6 flex flex-col gap-3 border-t border-mist pt-4 small:flex-row small:items-center small:gap-5">
      <span className="label-eyebrow shrink-0">What you need</span>
      <p className="flex-1 text-sm leading-relaxed text-ink-soft">
        A fine sieve, a bamboo whisk (chasen) and a wide bowl (chawan).
      </p>
      <div className="flex items-center gap-3">
        <Image
          src="/images/products/ritual-preparation-set-cutout.webp"
          alt=""
          width={56}
          height={56}
          className="h-14 w-14 object-contain"
        />
        <LocalizedClientLink
          href="/products/ritual-preparation-set"
          className="text-ink underline underline-offset-4 hover:text-matcha-dark text-storefront-small"
        >
          Ritual Preparation Set
        </LocalizedClientLink>
      </div>
    </div>
  )
}
