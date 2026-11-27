import { brand } from "@lib/brand"
import {
  policyPaths,
  returnsPolicy,
  shippingPolicy,
} from "@lib/policies"
import { getGradeMeta } from "@lib/util/grade"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import React from "react"

type ProductTabsProps = {
  product: HttpTypes.StoreProduct
}

const ProductTabs = ({ product }: ProductTabsProps) => {
  const meta = getGradeMeta(product)
  const m = (product.metadata ?? {}) as Record<string, unknown>
  const isTea = !!meta || m.kind === "flight" || m.kind === "bundle"

  const tabs: { label: string; component: React.ReactNode }[] = []

  if (isTea) {
    tabs.push({
      label: "How to brew",
      component: <BrewTab hojicha={meta?.kind === "hojicha"} />,
    })
  }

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

const BrewTab = ({ hojicha }: { hojicha?: boolean }) => {
  const steps = hojicha
    ? [
        ["Sift", "Sift 2–3g of hojicha into a cup or bowl."],
        [
          "Paste",
          "Whisk with 30ml of water at about 80°C (175°F) into a smooth paste.",
        ],
        [
          "Top",
          "Add 150ml of steamed milk for a latte, or 120ml of hot water to drink straight.",
        ],
      ]
    : [
        ["Sift", "Sift 2g (one heaped bamboo scoop) into a warm bowl."],
        ["Pour", "Add 70ml of water at about 75°C (165°F). Never boiling."],
        [
          "Whisk",
          "Whisk in a quick W-shape for 15–20 seconds until a fine foam forms.",
        ],
      ]

  return (
    <ol className="flex flex-col gap-2.5 pb-4 pt-1">
      {steps.map(([title, body], i) => (
        <li key={title} className="grid grid-cols-[1.75rem_1fr] gap-2 text-sm">
          <span className="font-mono text-xs text-ink-muted tabular-nums pt-0.5">
            0{i + 1}
          </span>
          <span>
            <span className="font-mono uppercase tracking-[0.12em] text-xs mr-2 text-ink">
              {title}
            </span>
            <span className="text-ink-soft">{body}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}

export default ProductTabs
