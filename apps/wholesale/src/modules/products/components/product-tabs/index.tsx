"use client"

import { HttpTypes } from "@medusajs/types"
import { Table, Text } from "@medusajs/ui"
import { useTranslations } from "next-intl"
import Markdown from "react-markdown"
import Accordion from "./accordion"

type ProductTabsProps = {
  product: Pick<
    HttpTypes.StoreProduct,
    "description" | "weight" | "height" | "width" | "length" | "metadata"
  >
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
  return (
    <div className="overflow-x-auto pb-4 pt-1">
      <Table className="w-full border border-mist">
        <Table.Body>
          {product.weight && (
            <Table.Row>
              <Table.Cell className="border-r">
                <span className="font-semibold">{t("weight")}</span>
              </Table.Cell>
              <Table.Cell className="px-4">
                {t("grams", { weight: product.weight })}
              </Table.Cell>
            </Table.Row>
          )}
          {(product.height || product.width || product.length) && (
            <Table.Row>
              <Table.Cell className="border-r">
                <span className="font-semibold">{t("dimensions")}</span>
              </Table.Cell>
              <Table.Cell className="px-4">
                {t("measurements", {
                  height: product.height ?? "–",
                  width: product.width ?? "–",
                  length: product.length ?? "–",
                })}
              </Table.Cell>
            </Table.Row>
          )}

          {product.metadata &&
            Object.entries(product.metadata).map(([key, value]) => (
              <Table.Row key={key}>
                <Table.Cell className="border-r">
                  <span className="font-semibold">{key}</span>
                </Table.Cell>
                <Table.Cell className="px-4">
                  <p>{value as string}</p>
                </Table.Cell>
              </Table.Row>
            ))}
        </Table.Body>
      </Table>
    </div>
  )
}

export default ProductTabs
