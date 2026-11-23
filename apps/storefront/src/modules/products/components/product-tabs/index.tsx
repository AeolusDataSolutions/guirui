"use client"

import { brand } from "@lib/brand"
import {
  policyPaths,
  returnsPolicy,
  shippingPolicy,
} from "@lib/policies"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Accordion from "./accordion"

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

export default ProductTabs
