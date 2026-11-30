"use client"

import { addToCartEventBus } from "@/lib/data/cart-event-bus"
import { priceView } from "@/lib/util/price-visibility"
import { useTranslations } from "next-intl"
import WholesalePrice from "../wholesale-price"
import { isVariantInStock } from "@/lib/util/inventory"
import { HttpTypes, StoreProduct, StoreProductVariant } from "@medusajs/types"
import { clx, Table } from "@medusajs/ui"
import Button from "@/modules/common/components/button"
import ShoppingBag from "@/modules/common/icons/shopping-bag"
import { useParams } from "next/navigation"
import { FormEvent, useState, useSyncExternalStore } from "react"
import BulkTableQuantity from "../bulk-table-quantity"

const ProductVariantsTable = ({
  product,
  region,
}: {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
}) => {
  const t = useTranslations("Product")
  const { countryCode } = useParams<{ countryCode: string }>()
  const [isAdding, setIsAdding] = useState(false)
  // Keeps the submit button enabled in server HTML so the form posts without JavaScript.
  const isHydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )
  const [lineItemsMap, setLineItemsMap] = useState<
    Map<
      string,
      StoreProductVariant & {
        product: StoreProduct
        quantity: number
      }
    >
  >(new Map())

  const totalQuantity = Array.from(lineItemsMap.values()).reduce(
    (acc, curr) => acc + curr.quantity,
    0
  )

  const handleQuantityChange = (variantId: string, quantity: number) => {
    setLineItemsMap((prev) => {
      const newLineItems = new Map(prev)

      if (!prev.get(variantId)) {
        newLineItems.set(variantId, {
          ...product.variants?.find((v) => v.id === variantId)!,
          product,
          quantity,
        })
      } else {
        newLineItems.set(variantId, {
          ...prev.get(variantId)!,
          quantity,
        })
      }

      return newLineItems
    })
  }

  const handleAddToCart = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (totalQuantity === 0) {
      return
    }

    setIsAdding(true)

    const lineItems = Array.from(lineItemsMap.values())
      .filter(({ quantity }) => quantity > 0)
      .map(({ quantity, ...variant }) => ({
        productVariant: {
          ...variant,
        },
        quantity,
      }))

    addToCartEventBus.emitCartAdd({
      lineItems,
      regionId: region.id,
    })

    setIsAdding(false)
  }

  return (
    <form
      method="post"
      action={`/${countryCode}/cart/add`}
      onSubmit={handleAddToCart}
      className="flex flex-col gap-4"
    >
      <div className="overflow-x-auto">
        <Table className="w-full border-0 text-storefront-small small:min-w-max">
          <Table.Header className="border-t-0 [&_tr]:border-b [&_tr]:border-mist">
            <Table.Row className="border-mist hover:!bg-transparent">
              <Table.HeaderCell className="hidden small:table-cell whitespace-nowrap px-2 py-2 text-xs font-normal text-ink-muted !pl-0">{t("sku")}</Table.HeaderCell>
              {product.options?.map((option) => {
                if (option.title === "Default option") {
                  return null
                }
                return (
                  <Table.HeaderCell key={option.id} className="whitespace-nowrap px-2 py-2 text-xs font-normal text-ink-muted">
                    {option.title}
                  </Table.HeaderCell>
                )
              })}
              <Table.HeaderCell className="whitespace-nowrap px-2 py-2 text-xs font-normal text-ink-muted">
                {t("price")}
              </Table.HeaderCell>
              <Table.HeaderCell className="hidden small:table-cell whitespace-nowrap px-2 py-2 text-xs font-normal text-ink-muted">
                {t("availability")}
              </Table.HeaderCell>
              <Table.HeaderCell className="whitespace-nowrap px-2 py-2 text-xs font-normal text-ink-muted !pr-0">
                {t("quantity")}
              </Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body className="border-none [&_tr]:border-mist">
            {product.variants?.map((variant, index) => {
              return (
                <Table.Row
                  key={variant.id}
                  className={clx("hover:!bg-transparent", {
                    "border-b-0": index === product.variants?.length! - 1,
                  })}
                >
                  <Table.Cell className="hidden small:table-cell whitespace-nowrap !pl-0 pr-2 py-2">{variant.sku}</Table.Cell>
                  {variant.options?.map((option, index) => {
                    if (option.value === "Default option value") {
                      return null
                    }
                    return (
                      <Table.Cell key={option.id} className="whitespace-nowrap px-2 py-2">
                        {option.value}
                      </Table.Cell>
                    )
                  })}
                  <Table.Cell className="px-2 py-2 small:whitespace-nowrap">
                    <WholesalePrice
                      access="approved"
                      currencyCode={region.currency_code}
                      view={priceView("approved", variant)}
                      showAmount={
                        variant.calculated_price?.original_amount != null
                      }
                    />
                  </Table.Cell>
                  <Table.Cell className="hidden small:table-cell whitespace-nowrap px-2 py-2">
                    {t(isVariantInStock(variant) ? "inStock" : "outOfStock")}
                  </Table.Cell>
                  <Table.Cell className="py-2 pl-1 !pr-0">
                    <BulkTableQuantity
                      variantId={variant.id}
                      label={t("variantQuantity", {
                        variant: variant.title ?? variant.sku ?? "",
                      })}
                      onChange={handleQuantityChange}
                    />
                  </Table.Cell>
                </Table.Row>
              )
            })}
          </Table.Body>
        </Table>
      </div>
      <Button
        type="submit"
        variant="primary"
        className="w-full"
        isLoading={isAdding}
        disabled={isHydrated && totalQuantity === 0}
        data-testid="add-product-button"
      >
        <ShoppingBag
          aria-hidden="true"
          fill="currentColor"
        />
        {isHydrated && totalQuantity === 0
          ? t("chooseVariants")
          : t("addToCart")}
      </Button>
    </form>
  )
}

export default ProductVariantsTable
