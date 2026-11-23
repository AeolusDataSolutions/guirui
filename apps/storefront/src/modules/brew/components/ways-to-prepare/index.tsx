"use client"

import { methodPath, type MethodSelection } from "@lib/preparation"
import PrepSteps from "@modules/brew/components/prep-steps"
import PrepToolsRow from "@modules/brew/components/prep-tools-row"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Accordion from "@modules/products/components/product-tabs/accordion"

/** Accordion of preparation methods suited to a product. */
export default function WaysToPrepare({
  selections,
}: {
  selections: MethodSelection[]
}) {
  if (!selections.length) {
    return null
  }

  return (
    <section aria-labelledby="ways-to-prepare-heading">
      <h2
        id="ways-to-prepare-heading"
        className="label-eyebrow mb-3 text-ink"
      >
        Ways to prepare
      </h2>
      <Accordion
        type="single"
        collapsible
        defaultValue={selections[0].method.id}
        className="border-t-[1.5px] border-ink"
      >
        {selections.map(({ method, recommended }) => (
          <Accordion.Item
            key={method.id}
            value={method.id}
            title={`${method.name} · ${method.gloss}`}
            subtitle={recommended ? "Recommended for this grade" : undefined}
          >
            <p className="py-3 text-sm leading-relaxed text-ink-soft">
              {method.summary}
            </p>
            <PrepSteps steps={method.steps} />
            <p className="pb-4 pt-2">
              <LocalizedClientLink
                href={methodPath(method.id)}
                className="font-mono text-xs uppercase tracking-label text-ink underline underline-offset-4 hover:text-matcha-dark"
              >
                Full guide
              </LocalizedClientLink>
            </p>
          </Accordion.Item>
        ))}
      </Accordion>
      <PrepToolsRow />
    </section>
  )
}
