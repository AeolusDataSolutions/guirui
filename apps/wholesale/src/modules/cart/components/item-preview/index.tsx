"use client"

import type { CompanyAccess } from "@/lib/util/company-status"
import LineItemPrice from "@/modules/common/components/line-item-price"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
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
      <div className="flex gap-x-4 items-start">
        <LocalizedClientLink href={`/products/${handle}`}>
          <Thumbnail
            thumbnail={item.thumbnail}
            size="square"
            className="bg-paper-deep w-10 h-10"
          />
        </LocalizedClientLink>
        <div className="flex flex-col gap-y-2 justify-between min-h-full self-stretch">
          <div className="flex flex-col">
            <span className="font-serif text-base leading-snug text-ink">
              {item.product?.title}
            </span>
            <span className="text-ink-muted text-xs">
              {item.variant?.title}
            </span>
          </div>
          <div className="flex small:flex-row flex-col gap-2">
            {(item.metadata?.note as string) && (
              <div className="flex gap-x-1">
                <span className="text-ink text-xs">{t("note")}</span>
                <span className="text-xs text-ink-muted italic truncate max-w-44 pr-px">
                  {item.metadata?.note as string}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="flex flex-col-reverse items-end justify-between">
        <LineItemPrice
          className="hidden small:flex"
          item={item}
          currencyCode={currencyCode}
          access={access}
        />
        <span className="self-end text-xs text-ink-muted italic">
          {item.quantity}x
        </span>
      </div>
    </div>
  )
}

export default ItemPreview
