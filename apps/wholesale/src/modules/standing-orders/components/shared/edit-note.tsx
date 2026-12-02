"use client"

import type { EditTarget, PausedBy } from "@/lib/util/standing-order"
import { useTranslations } from "next-intl"
import { useStandingOrderFormat } from "./use-format"

/** The note for a paused order, by who paused it. */
const RESUME_NOTES: Record<PausedBy, "resume" | "resumeGuirui" | "resumeOther"> = {
  you: "resume",
  guirui: "resumeGuirui",
  other: "resumeOther",
}

/** Says which shipment a change made now applies to. */
export default function EditNote({ target }: { target: EditTarget | null }) {
  const t = useTranslations("StandingOrder.account.applies")
  const format = useStandingOrderFormat()
  if (!target) return null

  const text =
    target.applies === "resume"
      ? t(RESUME_NOTES[target.pausedBy ?? "other"])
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
