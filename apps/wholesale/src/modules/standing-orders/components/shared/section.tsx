import { useId, type ReactNode } from "react"

/** A titled part of the standing order page; the heading names the region. */
export default function Section({
  title,
  children,
  testId,
}: {
  title: string
  children: ReactNode
  testId?: string
}) {
  const headingId = useId()
  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-y-3 border border-mist bg-paper p-4 small:p-6"
      data-testid={testId}
    >
      <h2 id={headingId} className="font-serif text-storefront-mobile-heading tracking-[-0.02em] text-ink">
        {title}
      </h2>
      {children}
    </section>
  )
}
