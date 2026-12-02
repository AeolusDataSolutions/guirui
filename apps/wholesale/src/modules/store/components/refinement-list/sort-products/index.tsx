"use client"

import { useSession } from "@/lib/context/session-context"
import { companyAccess } from "@/lib/util/company-status"
import { ChevronUpDown } from "@medusajs/icons"
import { useTranslations } from "next-intl"

export type SortOptions = "price_asc" | "price_desc" | "created_at"

type SortProductsProps = {
  sortBy: SortOptions
  setQueryParams: (name: string, value: SortOptions) => void
  "data-testid"?: string
}

const sortOptions = ["created_at", "price_asc", "price_desc"] as const

const SortProducts = ({
  "data-testid": dataTestId,
  sortBy,
  setQueryParams,
}: SortProductsProps) => {
  const t = useTranslations("Store")
  const { customer } = useSession()
  const handleChange = (value: SortOptions) => {
    setQueryParams("sortBy", value)
  }

  // Accounts under review get no prices, so the only order left is the default.
  if (companyAccess(customer) !== "approved") return null

  return (
    <div className="flex flex-wrap items-center gap-2 text-storefront-small">
      <span className="text-ink-muted">{t("sort")}</span>
      <div className="relative min-w-0 flex-1">
        <select
          className="storefront-field w-full appearance-none pl-2 pr-7"
          aria-label={t("sort")}
          value={sortBy}
          onChange={(e) => handleChange(e.target.value as SortOptions)}
          data-testid={dataTestId}
        >
          {sortOptions.map((option) => (
            <option key={option} value={option}>
              {t(option)}
            </option>
          ))}
        </select>
        <div className="absolute inset-y-0 right-0 flex items-center pr-2 pointer-events-none">
          <ChevronUpDown className="w-4 h-4 text-ink-muted" />
        </div>
      </div>
    </div>
  )
}

export default SortProducts
