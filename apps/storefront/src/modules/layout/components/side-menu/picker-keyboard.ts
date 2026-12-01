import type { KeyboardEvent } from "react"

export function openPickerOnEnter(event: KeyboardEvent<HTMLButtonElement>) {
  if (event.key !== "Enter") return

  // Headless UI treats Enter as form submission. Reuse its ArrowDown opening behavior.
  event.preventDefault()
  event.currentTarget.dispatchEvent(
    new window.KeyboardEvent("keydown", {
      key: "ArrowDown",
      bubbles: true,
      cancelable: true,
    })
  )
}
