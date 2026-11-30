import type { CompanyAccess } from "@/lib/util/company-status"
import { getCartApprovalStatus } from "@/lib/util/get-cart-approval-status"
import { convertToLocale } from "@/lib/util/money"
import ItemFull from "@/modules/cart/components/item-full"
import { B2BCart } from "@/types/global"
import { StoreCartLineItem } from "@medusajs/types"
import { Text, clx } from "@medusajs/ui"
import { useTranslations } from "next-intl"
import { useMemo } from "react"

type ItemsTemplateProps = {
  cart: B2BCart
  access: CompanyAccess
  showBorders?: boolean
  showTotal?: boolean
}

const ItemsTemplate = ({
  cart,
  access,
  showBorders = true,
  showTotal = true,
}: ItemsTemplateProps) => {
  const t = useTranslations("Cart")
  const items = cart?.items
  const totalQuantity = useMemo(
    () => cart?.items?.reduce((acc, item) => acc + item.quantity, 0),
    [cart?.items]
  )

  const { isPendingAdminApproval, isPendingSalesManagerApproval } =
    getCartApprovalStatus(cart)

  const isPendingApproval =
    isPendingAdminApproval || isPendingSalesManagerApproval

  return (
    <div className="w-full flex flex-col">
      <div className={clx("flex flex-col w-full", showBorders && "border-t border-mist")}>
        {items &&
          items.map((item: StoreCartLineItem) => {
            return (
              <ItemFull
                disabled={isPendingApproval || access !== "approved"}
                access={access}
                currencyCode={cart?.currency_code}
                showBorders={showBorders}
                key={item.id}
                item={
                  item as StoreCartLineItem & {
                    metadata?: { note?: string }
                  }
                }
              />
            )
          })}
      </div>
      {showTotal && access === "approved" && (
        <div className="flex items-start justify-between py-6 text-ink">
          <Text>{t("itemCount", { count: totalQuantity ?? 0 })}</Text>
          <Text>
            {convertToLocale({
              amount: cart?.item_total,
              currency_code: cart?.currency_code,
            })}
          </Text>
        </div>
      )}
    </div>
  )
}

export default ItemsTemplate
