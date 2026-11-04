"use client"

import { createContext, useContext, useMemo, useState } from "react"

type SelectedVariantContextValue = {
  variantId: string | null
  setVariantId: (id: string | null) => void
}

const SelectedVariantContext = createContext<SelectedVariantContextValue>({
  variantId: null,
  setVariantId: () => {},
})

/**
 * Holds the variant chosen on the product page so the gallery can follow it
 * on the client. Changing format must not navigate: a router navigation races
 * the add-to-cart server action and can discard its refreshed cart payload.
 */
export function SelectedVariantProvider({
  initialVariantId,
  children,
}: {
  initialVariantId?: string | null
  children: React.ReactNode
}) {
  const [variantId, setVariantId] = useState<string | null>(
    initialVariantId ?? null
  )
  const value = useMemo(() => ({ variantId, setVariantId }), [variantId])

  return (
    <SelectedVariantContext.Provider value={value}>
      {children}
    </SelectedVariantContext.Provider>
  )
}

export const useSelectedVariant = () => useContext(SelectedVariantContext)
