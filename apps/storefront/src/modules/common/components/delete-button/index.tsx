import { publishCart } from "@lib/cart-store"
import { deleteLineItem } from "@lib/data/cart"
import { Spinner, Trash } from "@medusajs/icons"
import { useCartStatus } from "@modules/cart/components/cart-status"
import ErrorMessage from "@modules/checkout/components/error-message"
import { clx } from "@modules/common/components/ui"
import { useState } from "react"

const DeleteButton = ({
  id,
  itemName,
  children,
  className,
  compact = false,
  showIcon = true,
  onError,
  "data-testid": dataTestId,
}: {
  id: string
  itemName: string
  children?: React.ReactNode
  className?: string
  compact?: boolean
  showIcon?: boolean
  onError?: (error: string | null) => void
  "data-testid"?: string
}) => {
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const announce = useCartStatus()
  const reportError = onError ?? setError

  const handleDelete = async () => {
    if (isDeleting) return

    reportError(null)
    setIsDeleting(true)
    try {
      publishCart(await deleteLineItem(id))
      announce(`Removed ${itemName} from your cart.`)
    } catch {
      reportError("Couldn’t remove this item. Please try again.")
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className={clx("min-w-0 text-small-regular", className)}>
      <button
        type="button"
        aria-label={`Remove ${itemName}`}
        aria-disabled={isDeleting || undefined}
        className={clx(
          "inline-flex items-center gap-x-1 text-ink-muted hover:text-ink transition-colors cursor-pointer",
          !showIcon
            ? "text-xs underline underline-offset-4 decoration-mist hover:decoration-ink py-1"
            : compact
              ? "min-h-11 min-w-11 justify-center xsmall:min-w-6 xsmall:justify-start"
              : "min-h-11 min-w-11"
        )}
        onClick={handleDelete}
        data-testid={dataTestId}
      >
        {isDeleting ? (
          <Spinner className="animate-spin" aria-hidden="true" />
        ) : showIcon ? (
          <Trash aria-hidden="true" />
        ) : null}
        {children && <span>{children}</span>}
      </button>
      <ErrorMessage error={error} />
    </div>
  )
}

export default DeleteButton
