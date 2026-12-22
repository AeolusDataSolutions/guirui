import { getPercentageDiff } from "@lib/util/get-percentage-diff"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { clx } from "@modules/common/components/ui"

type LineItemPriceProps = {
  item: HttpTypes.StoreCartLineItem | HttpTypes.StoreOrderLineItem
  style?: "default" | "tight"
  currencyCode: string
}

const LineItemPrice = ({
  item,
  style = "default",
  currencyCode,
}: LineItemPriceProps) => {
  const { total, original_total } = item
  const originalPrice = original_total ?? 0
  const currentPrice = total ?? 0
  const hasReducedPrice = currentPrice < originalPrice

  if (style === "tight") {
    return (
      <div className="flex flex-col items-end text-ui-fg-subtle">
        <span
          className={clx("text-base-regular whitespace-nowrap", {
            "text-ui-fg-interactive": hasReducedPrice,
          })}
          data-testid="product-price"
        >
          {convertToLocale({ labelCurrency: true, amount: currentPrice, currency_code: currencyCode })}
        </span>
        {hasReducedPrice && (
          <span
            className="whitespace-nowrap text-xs line-through text-ui-fg-muted"
            data-testid="product-original-price"
          >
            {convertToLocale({ labelCurrency: true, amount: originalPrice, currency_code: currencyCode })}
          </span>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-x-2 text-ui-fg-subtle items-end">
      <div className="text-left">
        {hasReducedPrice && (
          <>
            <p>
              <span className="text-ui-fg-subtle">Original: </span>
              <span
                className="line-through text-ui-fg-muted"
                data-testid="product-original-price"
              >
                {convertToLocale({ labelCurrency: true, 
                  amount: originalPrice,
                  currency_code: currencyCode,
                })}
              </span>
            </p>
            <span className="text-ui-fg-interactive">
              -{getPercentageDiff(originalPrice, currentPrice || 0)}%
            </span>
          </>
        )}
        <span
          className={clx("text-base-regular", {
            "text-ui-fg-interactive": hasReducedPrice,
          })}
          data-testid="product-price"
        >
          {convertToLocale({ labelCurrency: true, 
            amount: currentPrice,
            currency_code: currencyCode,
          })}
        </span>
      </div>
    </div>
  )
}

export default LineItemPrice
