"use client"

import { HttpTypes } from "@medusajs/types"
import { Text } from "@medusajs/ui"
import { useTranslations } from "next-intl"
import Markdown from "react-markdown"
import { buildSpecRows, type SpecRowId, type SpecsProduct } from "@/lib/util/product-specs"
import Accordion from "./accordion"

const SPEC_LABEL_KEYS = {
  grade: "specGrade",
  bestFor: "specBestFor",
  tastingNotes: "specTastingNotes",
  ingredients: "specIngredients",
  origin: "specOrigin",
  sourcing: "specSourcing",
  harvest: "specHarvest",
  netWeight: "specNetWeight",
  servings: "specServings",
  milling: "specMilling",
  packaging: "specPackaging",
  storage: "specStorage",
  producer: "specProducer",
  sku: "sku",
  weight: "weight",
  dimensions: "dimensions",
} as const satisfies Record<SpecRowId, string>

type ProductTabsProps = {
  product: Pick<HttpTypes.StoreProduct, "description"> & SpecsProduct
}

const ProductTabs = ({ product }: ProductTabsProps) => {
  const t = useTranslations("Product")
  const tabs = [
    {
      label: t("description"),
      component: <ProductSpecsTab product={product} />,
    },
    {
      label: t("specifications"),
      component: <ProductSpecificationsTab product={product} />,
    },
  ]

  return (
    <div className="border-t border-mist">
      {tabs.map((tab, index) => (
        <Accordion key={tab.label} title={tab.label} defaultOpen={index === 0}>
          {tab.component}
        </Accordion>
      ))}
    </div>
  )
}

const ProductSpecsTab = ({ product }: ProductTabsProps) => {
  return (
    <div className="max-w-prose pb-4 pt-1">
      <Markdown
        components={{
          p: ({ children }) => (
            <Text className="text-ink-muted mb-2">{children}</Text>
          ),
          h2: ({ children }) => (
            <Text className="font-serif text-xl text-ink my-4">
              {children}
            </Text>
          ),
          h3: ({ children }) => (
            <Text className="font-serif text-lg text-ink mb-2">{children}</Text>
          ),
        }}
      >
        {product.description ? product.description : "-"}
      </Markdown>
    </div>
  )
}

const ProductSpecificationsTab = ({ product }: ProductTabsProps) => {
  const t = useTranslations("Product")
  const rows = buildSpecRows(product)

  if (rows.length === 0) {
    return <p className="pb-4 pt-1">{"-"}</p>
  }

  return (
    <dl className="pb-4 pt-1">
      {rows.map((row) => (
        <div
          key={row.id}
          className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-4 border-t border-mist py-2.5 first:border-t-0"
        >
          <dt className="text-ink-muted">{t(SPEC_LABEL_KEYS[row.id])}</dt>
          <dd className="min-w-0 break-words text-ink">
            {row.valueKey ? t(row.valueKey, row.valueParams) : row.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export default ProductTabs
