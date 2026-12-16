"use client"

import { policyPaths, returnsPolicy, shippingPolicy } from "@lib/policies"
import { packaging as packagingFacts } from "@lib/brand"
import { methodsForProduct } from "@lib/preparation"
import { initialVariant, isTea, metadataList, positiveNumber, servingsFor, useLabels } from "@lib/retail-catalog"
import type { HttpTypes } from "@medusajs/types"
import PrepSpecs from "@modules/brew/components/prep-specs"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useSelectedVariant } from "@modules/products/context/selected-variant"
import Accordion from "./accordion"

const linkClass = "underline underline-offset-4 hover:text-matcha-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"

const teawareCareGuides = [
  { label: "How to care for a handmade ceramic chawan", href: "/journal/how-to-care-for-ceramic-chawan" },
  { label: "How to prepare, clean and maintain a bamboo matcha whisk", href: "/journal/how-to-clean-and-maintain-a-matcha-whisk" },
  { label: "When to replace your matcha whisk", href: "/journal/when-to-replace-a-matcha-whisk" },
  { label: "Explore the tools guide", href: "/brew/tools" },
]

function storageText() {
  return "Store sealed in a cool, dry, dark place. Use within about six weeks of opening."
}

export default function ProductTabs({ product }: { product: HttpTypes.StoreProduct }) {
  const { variantId } = useSelectedVariant()
  const variant = initialVariant(product, variantId)
  const metadata = product.metadata ?? {}
  const tea = isTea(product)
  const isRitualSet = product.handle === "ritual-preparation-set"
  const indicator = isRitualSet ? "plus" : "chevron"
  const notes = typeof metadata.tasting_notes === "string" ? metadata.tasting_notes : null
  const uses = metadataList(metadata.use).map((use) => useLabels[use] ?? use)
  const contents = metadataList(metadata.contents)
  const grams = positiveNumber(variant?.metadata?.net_grams)
  const servings = positiveNumber(variant?.metadata?.servings) ?? servingsFor(product, variant)
  const fact = (key: string) => {
    const value = metadata[key]
    return typeof value === "string" && value.trim() ? value : null
  }
  const packaging = variant?.metadata?.packaging ?? metadata.packaging
  const ingredients = metadata.kind === "hojicha" ? "Roasted green tea powder" : "Green tea powder"
  const preparation = methodsForProduct(product)[0]?.method

  return (
    <Accordion
      type="multiple"
      defaultValue={[isRitualSet ? "contents" : "about"]}
      className="w-full border-y border-mist text-left"
      aria-label="Product details"
    >
      {!isRitualSet && (
        <Accordion.Item value="about" title="About">
          {tea ? (
            <div className="space-y-2 py-2">
              {notes && <p><strong className="text-ink">Tasting notes</strong> {notes}</p>}
              {!!uses.length && <p><strong className="text-ink">Best for</strong> {uses.join(" · ")}</p>}
            </div>
          ) : (
            <p className="py-2">{product.subtitle || product.description}</p>
          )}
        </Accordion.Item>
      )}
      {tea ? (
        <>
          <Accordion.Item value="details" title="Details">
            <dl className="grid gap-y-2 py-2">
              {[
                { label: "Format", value: variant?.title },
                { label: "Net weight", value: grams && `${grams} g` },
                { label: "Servings", value: servings },
                { label: "Packaging", value: typeof packaging === "string" ? packaging : null },
                { label: "Ingredients", value: ingredients },
                { label: "Sourcing", value: fact("sourcing") },
                { label: "Harvest", value: fact("harvest") },
                { label: "Milling", value: fact("milling") },
                { label: "Storage", value: storageText() },
              ].map(({ label, value }) => value != null && (
                <div key={label}>
                  <dt className="font-medium text-ink">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </Accordion.Item>
          <Accordion.Item value="preparation" title="How to prepare">
            {preparation && (
              <ol className="list-decimal space-y-2 py-2 pl-5">
                {preparation.steps.slice(0, 3).map((step) => (
                  <li key={step.title}>
                    <p><strong className="text-ink">{step.title}.</strong> {step.body}</p>
                    <PrepSpecs step={step} />
                  </li>
                ))}
              </ol>
            )}
            <p className="py-2">
              <LocalizedClientLink href="/brew" className={linkClass}>
                Explore the Brew guide
              </LocalizedClientLink>
            </p>
          </Accordion.Item>
          <Accordion.Item value="materials" title="Materials & recycling">
            <div className="space-y-2 py-2">
              <p>{packagingFacts.summary}</p>
              <dl className="grid gap-y-2">
                {packagingFacts.materials.map(({ part, material, disposal }) => (
                  <div key={part}>
                    <dt className="font-medium text-ink">{part}</dt>
                    <dd>{material}. {disposal}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-storefront-small text-ink-muted">{packagingFacts.localNote}</p>
            </div>
          </Accordion.Item>
        </>
      ) : (
        <>
          <Accordion.Item value="contents" title="What's included" indicator={indicator}>
            <ul className="list-disc space-y-1 py-2 pl-5">
              {contents.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </Accordion.Item>
          <Accordion.Item value="care" title="Care" indicator={indicator}>
            <div className="space-y-3 py-2">
              {typeof metadata.care === "string" && <p>{metadata.care}</p>}
              <ul className="space-y-1.5">
                {teawareCareGuides.map(({ label, href }) => (
                  <li key={href}>
                    <LocalizedClientLink href={href} className={linkClass}>
                      {label}
                    </LocalizedClientLink>
                  </li>
                ))}
              </ul>
            </div>
          </Accordion.Item>
        </>
      )}
      <Accordion.Item value="shipping" title="Shipping & returns" indicator={indicator}>
        <div className="space-y-2 py-2">
          <p>{shippingPolicy.freeShippingLine} {shippingPolicy.processing}</p>
          <p>
            {returnsPolicy.problemLine}{" "}
            {tea
              ? returnsPolicy.openedNotReturnable
              : "Unused teaware in its original packaging can be returned within 30 days."}
          </p>
          <p>
            <LocalizedClientLink href={policyPaths.shipping} className={linkClass}>
              Shipping details
            </LocalizedClientLink>
            {" · "}
            <LocalizedClientLink href={policyPaths.returns} className={linkClass}>
              Returns
            </LocalizedClientLink>
          </p>
        </div>
      </Accordion.Item>
    </Accordion>
  )
}
