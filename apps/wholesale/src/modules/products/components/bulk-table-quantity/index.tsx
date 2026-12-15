"use client"

import QuantityStepper from "@/modules/common/components/quantity-stepper"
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

  const handleChange = (raw: string) => {
    const value = Number(raw) > max ? max.toString() : raw
    setQuantity(value)
    onChange(variantId, Number(value) || 0)
  }

  const handleAdd = () => {
    const q = Math.min(
      Math.max((Number(quantity) || 0) + (shiftPressed ? 10 : 1), 0),
      max
    )
    setQuantity(q.toString())
    onChange(variantId, q)
  }

  const handleSubtract = () => {
    const q = Math.max((Number(quantity) || 0) - (shiftPressed ? 10 : 1), 0)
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
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Shift") setShiftPressed(true)
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Shift") setShiftPressed(false)
    }
    window.addEventListener("keydown", onKeyDown)
    window.addEventListener("keyup", onKeyUp)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      window.removeEventListener("keyup", onKeyUp)
    }
  }, [])

  return (
    <QuantityStepper
      name={`quantity[${variantId}]`}
      value={quantity}
      numericValue={Number(quantity) || 0}
      min={0}
      max={max}
      inputLabel={label}
      decreaseLabel={t("decreaseQuantity", { label })}
      increaseLabel={t("increaseQuantity", { label })}
      onDecrement={handleSubtract}
      onIncrement={handleAdd}
      onInputChange={handleChange}
      onInputKeyDown={handleKeyDown}
    />
  )
}

export default BulkTableQuantity
