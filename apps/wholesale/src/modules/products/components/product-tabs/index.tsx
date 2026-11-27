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
    <div className="w-full">
      <div className="flex flex-col gap-y-2">
        {tabs.map((tab, i) => (
          <Accordion
            className="bg-paper-deep small:px-24 px-6"
            key={i}
            title={tab.label}
          >
            {tab.component}
          </Accordion>
        ))}
      </div>
    </div>
  )
}

const ProductSpecsTab = ({ product }: ProductTabsProps) => {
  return (
    <div className="text-small-regular py-8 xl:w-2/3">
      <Markdown
        components={{
          p: ({ children }) => (
            <Text className="text-neutral-950 mb-2">{children}</Text>
          ),
          h2: ({ children }) => (
            <Text className="text-xl text-neutral-950 my-4 font-semibold">
              {children}
            </Text>
          ),
          h3: ({ children }) => (
            <Text className="text-lg text-neutral-950 mb-2">{children}</Text>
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
    <div className="text-small-regular py-8">
      <Table className="rounded-lg shadow-borders-base overflow-hidden border-none">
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
