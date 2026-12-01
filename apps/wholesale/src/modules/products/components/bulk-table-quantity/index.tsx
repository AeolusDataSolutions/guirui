import { MinusMini, PlusMini } from "@medusajs/icons"
import { useTranslations } from "next-intl"
import { useEffect, useState } from "react"

type BulkTableQuantityProps = {
  variantId: string
  label: string
  max?: number
  onChange: (variantId: string, quantity: number) => void
}

const BulkTableQuantity = ({
  variantId,
  label,
  max = Infinity,
  onChange,
}: BulkTableQuantityProps) => {
  const t = useTranslations("Product")
  const [quantity, setQuantity] = useState("0")
  const [shiftPressed, setShiftPressed] = useState(false)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value =
      Number(e.target.value) > max ? max.toString() : e.target.value
    setQuantity(value)
    onChange(variantId, Number(value))
  }

  const handleAdd = () => {
    const q = Math.min(
      Math.max(Number(quantity) + (shiftPressed ? 10 : 1), 0),
      max
    )
    setQuantity(q.toString())
    onChange(variantId, q)
  }

  const handleSubtract = () => {
    const q = Math.max(Number(quantity) - (shiftPressed ? 10 : 1), 0)
    setQuantity(q.toString())
    onChange(variantId, q)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowUp") {
      e.preventDefault()
      handleAdd()
    }

    if (e.key === "ArrowDown") {
      e.preventDefault()
      handleSubtract()
    }
  }

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Shift") {
        setShiftPressed(true)
      }
    }

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Shift") {
        setShiftPressed(false)
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    window.addEventListener("keyup", handleKeyUp)

    return () => {
      window.removeEventListener("keydown", handleKeyDown)
      window.removeEventListener("keyup", handleKeyUp)
    }
  }, [])

  return (
    <div className="flex flex-row justify-between gap-2 w-full">
      <button
        type="button"
        aria-label={t("decreaseQuantity", { label })}
        onClick={() => handleSubtract()}
        className="btn-secondary min-w-8 px-0"
      >
        <MinusMini />
      </button>
      <input
        name={`quantity[${variantId}]`}
        aria-label={label}
        min={0}
        max={Number.isFinite(max) ? max : undefined}
        value={quantity}
        onChange={(e) => handleChange(e)}
        onKeyDown={handleKeyDown}
        type="number"
        className="storefront-field w-12 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button
        type="button"
        aria-label={t("increaseQuantity", { label })}
        onClick={() => handleAdd()}
        className="btn-secondary min-w-8 px-0"
      >
        <PlusMini />
      </button>
    </div>
  )
}

export default BulkTableQuantity
