"use client"

import { updateRegion } from "@lib/data/cart"
import { clx } from "@modules/common/components/ui"
import { useParams, usePathname } from "next/navigation"
import { useState, useTransition } from "react"

export type RegionOption = { code: string; label: string; currency: string }

/** Footer switch between the countries we ship to. */
export default function RegionSwitch({ options }: { options: RegionOption[] }) {
  const { countryCode } = useParams<{ countryCode: string }>()
  const pathname = usePathname()
  const [isPending, startTransition] = useTransition()
  const [failed, setFailed] = useState(false)

  if (options.length < 2) return null

  const path = pathname.slice(`/${countryCode}`.length)

  const choose = (code: string) => {
    if (code === countryCode || isPending) return
    setFailed(false)
    startTransition(async () => {
      try {
        await updateRegion(code, path)
      } catch (error) {
        // The server action redirects on success, which surfaces as a thrown signal.
        if (isRedirect(error)) throw error
        setFailed(true)
      }
    })
  }

  return (
    <div
      role="group"
      aria-label="Ship to"
      className="flex flex-wrap items-center gap-x-4 gap-y-1"
      data-testid="region-switch"
    >
      <span aria-hidden="true">Ship to</span>
      {options.map(({ code, label, currency }) => {
        const current = code === countryCode
        return (
          <button
            key={code}
            type="button"
            aria-pressed={current}
            aria-disabled={isPending || undefined}
            onClick={() => choose(code)}
            className={clx(
              "inline-flex min-h-11 items-center underline-offset-4 hover:underline",
              current && "text-paper underline"
            )}
          >
            {label} ({currency})
          </button>
        )
      })}
      <span role="status" className="sr-only">
        {isPending ? "Changing country" : ""}
      </span>
      {failed && (
        <span role="alert" className="text-paper">
          We couldn&apos;t change the country. Please try again.
        </span>
      )}
    </div>
  )
}

function isRedirect(error: unknown) {
  const digest = (error as { digest?: unknown } | null)?.digest
  return typeof digest === "string" && digest.startsWith("NEXT_REDIRECT")
}
