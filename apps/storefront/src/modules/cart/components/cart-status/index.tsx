"use client"

import { createContext, useCallback, useContext, useState, type ReactNode } from "react"

const CartStatusContext = createContext((_message: string) => {})

export function useCartStatus() {
  return useContext(CartStatusContext)
}

export default function CartStatus({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState({ message: "", revision: 0 })

  const announce = useCallback((message: string) => {
    setStatus((previous) => ({ message, revision: previous.revision + 1 }))
  }, [])

  return (
    <CartStatusContext.Provider value={announce}>
      <div role="status" className="sr-only">
        {status.message && <span key={status.revision}>{status.message}</span>}
      </div>
      {children}
    </CartStatusContext.Provider>
  )
}
