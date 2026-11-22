import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"

/** Ruled "what you need" row linking to the whisk and bowl set. */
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
          alt="The Guirui whisk and bowl set"
          width={56}
          height={56}
          className="h-14 w-14 border-rule border-ink object-cover"
        />
        <LocalizedClientLink
          href="/products/whisk-and-bowl-set"
          className="font-mono text-xs uppercase tracking-label text-ink underline underline-offset-4 hover:text-matcha-dark"
        >
          Shop the Whisk & Bowl Set
        </LocalizedClientLink>
      </div>
    </div>
  )
}
