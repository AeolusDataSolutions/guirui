import type { Status } from "./use-act"

/**
 * The announcement of a change in one section. Both regions are always in the
 * page, so a screen reader hears text put into them.
 */
export default function StatusMessage({
  scope,
  status,
}: {
  scope: string
  status: Status | null
}) {
  const mine = status?.scope === scope ? status : null
  return (
    <>
      <p
        role="status"
        className="min-w-0 break-words text-storefront-small text-ink-soft empty:hidden"
        data-testid={`standing-order-status-${scope}`}
      >
        {mine?.kind === "ok" ? mine.text : null}
      </p>
      <p
        role="alert"
        className="min-w-0 break-words text-storefront-small text-ember empty:hidden"
        data-testid={`standing-order-error-${scope}`}
      >
        {mine?.kind === "error" ? mine.text : null}
      </p>
    </>
  )
}
