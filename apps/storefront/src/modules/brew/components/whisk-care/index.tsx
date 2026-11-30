type CareStep = { title: string; body: string }

/** Numbered whisk care steps. */
export default function WhiskCare({ steps }: { steps: CareStep[] }) {
  return (
    <ol className="divide-y divide-mist border-y border-mist">
      {steps.map((step, i) => (
        <li key={step.title} className="grid grid-cols-[2.5rem_1fr] gap-x-3 py-4">
          <span className="label-eyebrow">
            {String(i + 1).padStart(2, "0")}
          </span>
          <div className="flex flex-col gap-1">
            <span className="editorial-heading text-storefront-mobile-heading">{step.title}</span>
            <p className="text-sm leading-relaxed text-ink-soft">{step.body}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}
