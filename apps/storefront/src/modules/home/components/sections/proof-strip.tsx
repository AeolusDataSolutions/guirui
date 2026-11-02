import { brand, fanjingshan } from "@lib/brand"
import { Eyebrow } from "@modules/common/components/label"

const ProofStrip = () => {
  const cells = [
    {
      label: "Where",
      value: "UNESCO World Heritage Site",
      detail: `${fanjingshan.name}, inscribed ${fanjingshan.heritageYear}`,
    },
    {
      label: "Who",
      value: "Small independent farm",
      detail: "One grower, one protected plot",
    },
    {
      label: "How",
      value: brand.farmingShort,
      detail: "Shade-grown, hand-picked, stone-milled",
    },
    {
      label: "Proof",
      value: "Every lot lab-tested",
      detail: "Reports published per lot",
    },
  ]

  return (
    <section className="border-b-rule border-ink" aria-label="Why Guirui">
      <div className="grid grid-cols-2 small:grid-cols-4 gap-[1.5px] bg-ink">
        {cells.map((cell) => (
          <div
            key={cell.label}
            className="bg-paper p-5 small:p-8 flex flex-col gap-2"
          >
            <Eyebrow>{cell.label}</Eyebrow>
            <p className="display text-xl small:text-2xl">{cell.value}</p>
            <p className="text-xs text-ink-muted">{cell.detail}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

export default ProofStrip
