import { PREP_METHODS } from "@lib/preparation"
import PrepSteps from "@modules/brew/components/prep-steps"
import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export default function BrewSteps() {
  return (
    <section className="border-t border-mist bg-paper-light text-ink">
      <div className="content-container flex flex-col gap-10 py-14 small:py-20">
        <div className="flex flex-col gap-4 small:flex-row small:items-end small:justify-between">
          <div className="flex flex-col gap-3">
            <Eyebrow>Brew in 60 seconds</Eyebrow>
            <h2 className="editorial-heading text-3xl xsmall:text-4xl small:text-[2.75rem]">
              One bowl, three steps
            </h2>
          </div>
          <LocalizedClientLink href="/brew" className="btn-outline self-start small:self-end">
            Lattes, koicha and more
          </LocalizedClientLink>
        </div>
        <PrepSteps steps={PREP_METHODS.usucha.steps} variant="illustrated" />
      </div>
    </section>
  )
}
