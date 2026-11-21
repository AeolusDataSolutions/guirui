import { Metadata } from "next"

/** Carts are per visitor and never belong in search results. */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default function CartLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
