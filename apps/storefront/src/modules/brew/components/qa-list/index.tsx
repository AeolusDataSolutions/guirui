import { type PrepQA } from "@lib/preparation"

/** Accessible disclosure list of question and answer pairs (native details). */
export default function QaList({ items }: { items: PrepQA[] }) {
  if (items.length === 0) {
    return null
  }

  return (
    <div className="max-w-2xl border-t-rule border-ink">
      {items.map(({ q, a }) => (
        <details key={q} className="group border-b-rule border-ink">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-mono text-xs uppercase tracking-label text-ink [&::-webkit-details-marker]:hidden">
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
