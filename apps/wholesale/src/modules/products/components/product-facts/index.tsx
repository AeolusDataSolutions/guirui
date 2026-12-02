import { isProductInStock } from "@/lib/util/inventory"
import { useTranslations } from "next-intl"
import {
  CheckCircleSolid,
  ExclamationCircleSolid,
  InformationCircleSolid,
} from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"

const ProductFacts = ({ product }: { product: HttpTypes.StoreProduct }) => {
  const t = useTranslations("Product")
  const managedVariants = product.variants?.filter(
    (variant) => variant.manage_inventory !== false
  )

  const hasManageInventory = !!managedVariants?.length

  return (
    <div className="flex flex-col gap-y-2 w-full text-storefront-small text-ink-muted">
      {hasManageInventory &&
        (isProductInStock(product) ? (
          <span className="flex items-center gap-x-2">
            <CheckCircleSolid className="text-matcha-dark" />
            {t("inStock")}
          </span>
        ) : (
          <span className="flex items-center gap-x-2 ">
            <ExclamationCircleSolid className="text-ember" />
            {t("outOfStock")}
          </span>
        ))}
      <span className="flex items-center gap-x-2">
        {product.mid_code && (
          <>
            <InformationCircleSolid />
            {t("mid", { code: product.mid_code })}
          </>
        )}
      </span>
    </div>
  )
}

export default ProductFacts
