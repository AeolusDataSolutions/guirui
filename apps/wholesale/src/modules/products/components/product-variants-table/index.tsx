"use client"

import { addToCartEventBus } from "@/lib/data/cart-event-bus"
import { breakForQuantity, type PriceBreak } from "@/lib/util/price-breaks"
import { isOrderable, priceView, type PriceView } from "@/lib/util/price-visibility"
import { useSession } from "@/lib/context/session-context"
import { isSampleProduct, MAX_FREE_QUANTITY } from "@/lib/util/samples"
import { useTranslations } from "next-intl"
import WholesalePrice from "../wholesale-price"
import { isVariantInStock } from "@/lib/util/inventory"
import { HttpTypes, StoreProduct, StoreProductVariant } from "@medusajs/types"
import { clx, Table } from "@medusajs/ui"
import Button from "@/modules/common/components/button"
import ShoppingBag from "@/modules/common/icons/shopping-bag"
import { useParams } from "next/navigation"
import { FormEvent, useState, useSyncExternalStore } from "react"
import BulkQuoteModal from "../bulk-quote-modal"
import BulkTableQuantity from "../bulk-table-quantity"
import QuantityPrices from "../quantity-prices"

const ProductVariantsTable = ({
  product,
  region,
  priceBreaks,
  orderedSampleIds,
}: {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  priceBreaks: Record<string, PriceBreak[]>
  orderedSampleIds: readonly string[]
}) => {
  const t = useTranslations("Product")
  const { countryCode } = useParams<{ countryCode: string }>()
  const { cart } = useSession()
  const isSample = isSampleProduct(product)
  const [isAdding, setIsAdding] = useState(false)
  const [quoteTarget, setQuoteTarget] = useState<{
    variantId: string
    sku?: string | null
  } | null>(null)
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

  const variants = product.variants ?? []
  const hasLadder = ({ id }: StoreProductVariant) =>
    (priceBreaks[id]?.length ?? 0) > 1
  const sampleStatus = (variantId: string) => {
    if (!isSample) return null
    if (orderedSampleIds.includes(variantId)) return t("sampleOrdered")

    return cart?.items?.some((item) => item.variant_id === variantId)
      ? t("sampleInCart")
      : null
  }
  const currentBreak = (variantId: string) =>
    breakForQuantity(
      priceBreaks[variantId] ?? [],
      Math.max(lineItemsMap.get(variantId)?.quantity ?? 0, 1)
    )
  const priceFor = (variant: StoreProductVariant): PriceView => {
    const step = currentBreak(variant.id)
    return step
      ? { kind: "wholesale", price: step.amount }
      : priceView("approved", variant)
  }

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
        <Table className="w-full border-0 text-storefront-small">
          <Table.Header className="border-t-0 [&_tr]:border-b [&_tr]:border-mist">
            <Table.Row className="border-mist hover:!bg-transparent">
              <Table.HeaderCell className="hidden xlarge:table-cell whitespace-nowrap px-2 py-2 text-xs font-normal text-ink-muted !pl-0">{t("sku")}</Table.HeaderCell>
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
              <Table.HeaderCell className="hidden xlarge:table-cell whitespace-nowrap px-2 py-2 text-xs font-normal text-ink-muted">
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
                  <Table.Cell className="hidden xlarge:table-cell whitespace-nowrap !pl-0 pr-2 py-2">{variant.sku}</Table.Cell>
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
                  <Table.Cell className="px-2 py-2">
                    <WholesalePrice
                      currencyCode={region.currency_code}
                      view={priceFor(variant)}
                    />
                  </Table.Cell>
                  <Table.Cell className="hidden xlarge:table-cell whitespace-nowrap px-2 py-2">
                    {t(isVariantInStock(variant) ? "inStock" : "outOfStock")}
                  </Table.Cell>
                  <Table.Cell className="py-2 pl-1 !pr-0">
                    {sampleStatus(variant.id) ?? (isOrderable(variant) && (
                      <BulkTableQuantity
                        variantId={variant.id}
                        max={isSample ? MAX_FREE_QUANTITY : undefined}
                        label={t("variantQuantity", {
                          variant: variant.title ?? variant.sku ?? "",
                        })}
                        onChange={handleQuantityChange}
                      />
                    ))}
                  </Table.Cell>
                </Table.Row>
              )
            })}
          </Table.Body>
        </Table>
      </div>
      {variants.filter(hasLadder).map(({ id, title, sku }) => (
        <div key={id} className="space-y-1">
          {variants.length > 1 && (
            <p className="text-storefront-small font-medium">{title}</p>
          )}
          <QuantityPrices
            breaks={priceBreaks[id] ?? []}
            current={currentBreak(id)}
            currencyCode={region.currency_code}
            onRequestQuote={() => setQuoteTarget({ variantId: id, sku })}
          />
        </div>
      ))}
      {quoteTarget && (
        <BulkQuoteModal
          key={quoteTarget.variantId}
          open
          onOpenChange={(open) => {
            if (!open) setQuoteTarget(null)
          }}
          productTitle={product.title}
          variantSku={quoteTarget.sku}
          initialQuantity={
            lineItemsMap.get(quoteTarget.variantId)?.quantity ?? 0
          }
          currencyCode={region.currency_code}
        />
      )}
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
