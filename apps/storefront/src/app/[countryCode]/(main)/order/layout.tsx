import { Metadata } from "next"

/** Order confirmations and transfer links are private to the buyer. */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default function OrderLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
