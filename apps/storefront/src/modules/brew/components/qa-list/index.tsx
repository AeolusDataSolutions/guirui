import { type PrepQA } from "@lib/preparation"

/** Accessible disclosure list of question and answer pairs (native details). */
export default function QaList({ items }: { items: PrepQA[] }) {
  if (items.length === 0) {
    return null
  }

  return (
    <div className="max-w-2xl border-t border-mist">
      {items.map(({ q, a }) => (
        <details key={q} className="group border-b border-mist">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-ink [&::-webkit-details-marker]:hidden text-storefront-small">
            {q}
            <span aria-hidden className="group-open:hidden">+</span>
            <span aria-hidden className="hidden group-open:inline">–</span>
          </summary>
          <p className="pb-4 text-sm leading-relaxed text-ink-soft">{a}</p>
        </details>
      ))}
    </div>
  )
}
