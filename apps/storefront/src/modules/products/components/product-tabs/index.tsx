import { brand } from "@lib/brand"
import {
  policyPaths,
  returnsPolicy,
  shippingPolicy,
} from "@lib/policies"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import React from "react"

type ProductTabsProps = {
  product: HttpTypes.StoreProduct
}

const ProductTabs = ({ product }: ProductTabsProps) => {
  const m = (product.metadata ?? {}) as Record<string, unknown>

  const tabs: { label: string; component: React.ReactNode }[] = []

  if (m.kind === "teaware" && typeof m.care === "string") {
    tabs.push({ label: "Care", component: <TabText>{m.care}</TabText> })
  }

  tabs.push(
    {
      label: "Storage & freshness",
      component: (
        <TabText>
          Keep sealed in a cool, dry, dark place and use within about six weeks
          of opening. Once opened, refrigerating the tin or pouch helps keep the
          colour bright. Always let it come to room temperature before opening
          to avoid condensation.
        </TabText>
      ),
    },
    {
      label: "Shipping & returns",
      component: (
        <div className="flex flex-col gap-3 pb-4 pt-1">
          <p className="text-sm leading-relaxed text-ink-soft">
            {shippingPolicy.freeShippingLine} {transitSummary()}
          </p>
          <p className="text-sm leading-relaxed text-ink-soft">
            {returnsPolicy.problemLine} {returnsPolicy.openedNotReturnable}
          </p>
          <p className="text-xs font-mono uppercase tracking-[0.12em] text-ink-soft">
            <LocalizedClientLink
              href={policyPaths.returns}
              className="underline underline-offset-4 hover:text-matcha-dark"
            >
              Read {returnsPolicy.name}
            </LocalizedClientLink>
            {" · "}
            <LocalizedClientLink
              href={policyPaths.shipping}
              className="underline underline-offset-4 hover:text-matcha-dark"
            >
              Shipping details
            </LocalizedClientLink>
          </p>
        </div>
      ),
    },
    {
      label: "Made by",
      component: (
        <TabText>
          Grown and milled by {brand.legalName}, Tongren, Guizhou, China.
          Imported by {brand.importer}. Product of China.
        </TabText>
      ),
    }
  )

  return (
    <div
      className="w-full border-t border-b border-mist divide-y divide-mist"
      aria-label="Product details"
    >
      {tabs.map((tab) => (
        <details key={tab.label} className="group">
          <summary className="list-none [&::-webkit-details-marker]:hidden flex items-center gap-2.5 py-3.5 cursor-pointer select-none text-ink hover:text-matcha-dark transition-colors">
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="w-3.5 h-3.5 shrink-0 text-ink-muted -rotate-90 group-open:rotate-0 motion-safe:transition-transform motion-safe:duration-200"
            >
              <polyline points="4 6 8 10 12 6" />
            </svg>
            <span className="font-mono text-[11px] uppercase tracking-[0.14em]">
              {tab.label}
            </span>
          </summary>
          <div className="pl-6 pr-1">{tab.component}</div>
        </details>
      ))}
    </div>
  )
}

/** One line per region from the shipping transit table in policies.ts. */
const transitSummary = () =>
  shippingPolicy.transit
    .map(
      ({ region, standard, express }) =>
        `${region}: standard ${standard}, express ${express}.`
    )
    .join(" ")

const TabText = ({ children }: { children: React.ReactNode }) => (
  <p className="text-sm leading-relaxed text-ink-soft pb-4 pt-1">{children}</p>
)

export default ProductTabs
