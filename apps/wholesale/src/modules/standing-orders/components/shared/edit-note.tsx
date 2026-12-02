"use client"

import type { EditTarget } from "@/lib/util/standing-order"
import { useTranslations } from "next-intl"
import { useStandingOrderFormat } from "./use-format"

/** Says which shipment a change made now applies to. */
export default function EditNote({ target }: { target: EditTarget | null }) {
  const t = useTranslations("StandingOrder.account.applies")
  const format = useStandingOrderFormat()
  if (!target) return null

  const text =
    target.applies === "resume"
      ? t("resume")
      : target.applies === "upcoming" && target.shipOn
        ? t("upcoming", { date: format.date(target.shipOn) })
        : target.shipOn
          ? t("following", { date: format.date(target.shipOn) })
          : t("followingNext")

  return (
    <p className="break-words text-storefront-small text-ink-muted" data-testid="standing-order-edit-note">
      {text}
    </p>
  )
}
