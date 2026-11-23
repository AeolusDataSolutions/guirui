import { PREP_METHODS } from "@lib/preparation"
import PrepSteps from "@modules/brew/components/prep-steps"
import { DisplayHeading, Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export default function BrewSteps() {
  return (
    <section className="border-b-rule border-ink bg-paper text-ink">
      <div className="content-container flex flex-col gap-10 py-12 small:py-16">
        <div className="flex flex-col gap-4 small:flex-row small:items-end small:justify-between">
          <div className="flex flex-col gap-4">
            <Eyebrow>Brew in 60 seconds</Eyebrow>
            <DisplayHeading className="text-5xl">
              One bowl, three steps
            </DisplayHeading>
          </div>
          <LocalizedClientLink
            href="/brew"
            className="font-mono text-xs uppercase tracking-label underline underline-offset-4 hover:text-matcha-dark"
          >
            Lattes, koicha and more →
          </LocalizedClientLink>
        </div>
        <PrepSteps steps={PREP_METHODS.usucha.steps} variant="illustrated" />
      </div>
    </section>
  )
}
