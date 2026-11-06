"use client"

import { brand } from "@lib/brand"
import {
  policyPaths,
  returnsPolicy,
  shippingPolicy,
} from "@lib/policies"
import { getGradeMeta } from "@lib/util/grade"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Accordion from "./accordion"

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
        <>
          <TabText>
            {shippingPolicy.freeShippingLine} {transitSummary()}
          </TabText>
          <TabText>
            {returnsPolicy.problemLine} {returnsPolicy.openedNotReturnable}
          </TabText>
          <p className="text-sm leading-relaxed text-ink-soft pb-4">
            <LocalizedClientLink
              href={policyPaths.returns}
              className="underline underline-offset-4"
            >
              Read {returnsPolicy.name}
            </LocalizedClientLink>
            {" · "}
            <LocalizedClientLink
              href={policyPaths.shipping}
              className="underline underline-offset-4"
            >
              Shipping details
            </LocalizedClientLink>
          </p>
        </>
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
    <div className="w-full border-t-rule border-ink">
      <Accordion type="multiple">
        {tabs.map((tab) => (
          <Accordion.Item
            key={tab.label}
            title={tab.label}
            headingSize="medium"
            value={tab.label}
          >
            {tab.component}
          </Accordion.Item>
        ))}
      </Accordion>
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
  <p className="text-sm leading-relaxed text-ink-soft py-4">{children}</p>
)

const BrewTab = ({ hojicha }: { hojicha?: boolean }) => {
  const steps = hojicha
    ? [
        ["Sift", "Sift 2–3g of hojicha into a cup or bowl."],
        ["Paste", "Whisk with 30ml of water at about 80°C (175°F) into a smooth paste."],
        ["Top", "Add 150ml of steamed milk for a latte, or 120ml of hot water to drink straight."],
      ]
    : [
        ["Sift", "Sift 2g (one heaped bamboo scoop) into a warm bowl."],
        ["Pour", "Add 70ml of water at about 75°C (165°F). Never boiling."],
        ["Whisk", "Whisk in a quick W-shape for 15–20 seconds until a fine foam forms."],
      ]

  return (
    <ol className="flex flex-col gap-3 py-4">
      {steps.map(([title, body], i) => (
        <li key={title} className="grid grid-cols-[2rem_1fr] gap-2 text-sm">
          <span className="font-mono text-ink-muted">0{i + 1}</span>
          <span>
            <span className="font-mono uppercase tracking-label text-xs mr-2">{title}</span>
            <span className="text-ink-soft">{body}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}

export default ProductTabs
