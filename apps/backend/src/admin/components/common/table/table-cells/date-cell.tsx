import { Tooltip } from "@medusajs/ui"
import { useTranslation } from "react-i18next"
import { PlaceholderCell } from "./placeholder-cell"

type DateCellProps = {
  date?: Date | string | null
}

export const DateCell = ({ date }: DateCellProps) => {
  const { i18n } = useTranslation()
  const value = date && new Date(date)

  if (!value || Number.isNaN(value.getTime())) {
    return <PlaceholderCell />
  }

  const locale = i18n.resolvedLanguage
  const day = value.toLocaleDateString(locale, { dateStyle: "medium" })
  const timestamp = value.toLocaleString(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })

  return (
    <div className="flex h-full w-full items-center overflow-hidden">
      <Tooltip content={timestamp}>
        <time className="truncate" dateTime={value.toISOString()}>
          {day}
        </time>
      </Tooltip>
    </div>
  )
}

export const DateHeader = () => {
  const { t } = useTranslation()

  return (
    <div className="flex h-full w-full items-center">
      <span className="truncate">{t("fields.date")}</span>
    </div>
  )
}
