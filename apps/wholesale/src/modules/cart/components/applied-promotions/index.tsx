import { HttpTypes } from "@medusajs/types"
import Tag from "@/modules/common/components/tag"
import { Text } from "@medusajs/ui"
import { useTranslations } from "next-intl"

const AppliedPromotions = ({
  promotions,
}: {
  promotions: HttpTypes.StorePromotion[]
}) => {
  const t = useTranslations("Layout")

  return (
    <div className="flex flex-wrap items-center gap-2 border-y border-mist py-3">
      <Text>{t("appliedPromotions")}</Text>
      {promotions?.map((promotion) => (
        <Tag key={promotion.id}>
          {promotion.code}
        </Tag>
      ))}
    </div>
  )
}

export default AppliedPromotions
