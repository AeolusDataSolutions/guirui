"use client"

import type { CompanyAccess } from "@/lib/util/company-status"
import LineItemPrice from "@/modules/common/components/line-item-price"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import QuantityBadge from "@/modules/common/components/quantity-badge"
import Thumbnail from "@/modules/products/components/thumbnail"
import { HttpTypes } from "@medusajs/types"
import { useTranslations } from "next-intl"
import { clx } from "@medusajs/ui"

type ItemProps = {
  item: HttpTypes.StoreCartLineItem
  showBorders?: boolean
  currencyCode: string
  access: CompanyAccess
}

const ItemPreview = ({
  item,
  showBorders = true,
  currencyCode,
  access,
}: ItemProps) => {
  const t = useTranslations("Cart")
  const { handle } = item.product ?? {}

  return (
    <div
      className={clx(
        "flex h-full w-full items-center justify-between gap-4",
        showBorders && "border-b border-mist py-4"
      )}
    >
      <div className="flex items-start gap-x-4">
        <LocalizedClientLink
          href={`/products/${handle}`}
          className="relative flex w-14 shrink-0"
        >
          <Thumbnail
            thumbnail={item.thumbnail}
            size="square"
            className="h-14 w-14"
          />
          <QuantityBadge quantity={item.quantity} />
        </LocalizedClientLink>
        <div className="flex flex-col justify-between gap-y-1 self-stretch">
          <div className="flex flex-col">
            <span className="font-serif text-base leading-snug text-ink">
              {item.product?.title}
            </span>
            <span className="text-xs text-ink-muted">
              {item.variant?.title}
            </span>
          </div>
          {(item.metadata?.note as string) && (
            <div className="flex gap-x-1">
              <span className="text-xs text-ink">{t("note")}</span>
              <span className="max-w-44 truncate pr-px text-xs italic text-ink-muted">
                {item.metadata?.note as string}
              </span>
            </div>
          )}
        </div>
      </div>
      <LineItemPrice
        item={item}
        currencyCode={currencyCode}
        access={access}
      />
    </div>
  )
}

export default ItemPreview
