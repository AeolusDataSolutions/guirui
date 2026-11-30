import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"

/** Ruled "what you need" row linking to the preparation set and whisk. */
export default function PrepToolsRow() {
  return (
    <div className="mt-6 flex flex-col gap-3 border-t-[1.5px] border-ink pt-4 small:flex-row small:items-center small:gap-5">
      <span className="label-eyebrow shrink-0">What you need</span>
      <p className="flex-1 text-sm leading-relaxed text-ink-soft">
        A fine sieve, a bamboo whisk (chasen) and a wide bowl (chawan).
      </p>
      <div className="flex items-center gap-3">
        <Image
          src="/images/products/whisk-and-bowl-1.webp"
          alt="A matcha bowl, whisk and bamboo spoon"
          width={56}
          height={56}
          className="h-14 w-14 border-rule border-ink object-cover"
        />
        <LocalizedClientLink
          href="/products/ritual-preparation-set"
          className="font-mono text-xs uppercase tracking-label text-ink underline underline-offset-4 hover:text-matcha-dark"
        >
          Ritual Preparation Set
        </LocalizedClientLink>
        <LocalizedClientLink
          href="/products/bamboo-whisk"
          className="font-mono text-xs uppercase tracking-label text-ink underline underline-offset-4 hover:text-matcha-dark"
        >
          Bamboo Whisk
        </LocalizedClientLink>
      </div>
    </div>
  )
}
