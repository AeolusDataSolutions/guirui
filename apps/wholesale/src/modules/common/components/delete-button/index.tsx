import { useCart } from "@/lib/context/cart-context"
import { clx } from "@medusajs/ui"
import Spinner from "@/modules/common/icons/spinner"
import { useState } from "react"

const DeleteButton = ({
  id,
  className,
  disabled,
}: {
  id: string
  className?: string
  disabled?: boolean
}) => {
  const [isDeleting, setIsDeleting] = useState(false)

  const { handleDeleteItem } = useCart()

  const handleDelete = async (id: string) => {
    setIsDeleting(true)
    await handleDeleteItem(id)
  }

  return (
    <div
      className={clx(
        "flex items-center justify-between text-small-regular",
        className
      )}
    >
      <button
        className={clx(
          "flex min-h-11 items-center justify-center whitespace-nowrap px-1 text-storefront-small text-ink-muted underline underline-offset-4 hover:text-ink",
          disabled ? "opacity-50 pointer-events-none" : "opacity-100"
        )}
        onClick={() => handleDelete(id)}
        disabled={disabled}
      >
        {isDeleting ? <Spinner size={12} /> : "Remove"}
      </button>
    </div>
  )
}

export default DeleteButton
