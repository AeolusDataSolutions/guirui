import { methodPath, type PrepMethod } from "@lib/preparation"
import { TEMPERATURE_LABELS } from "@modules/brew/components/method-card/labels"
import PrepSteps from "@modules/brew/components/prep-steps"
import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"

/** Full detail for one method; the id is a deep-link target (/brew#usucha); the full guide lives at /brew/<id>. */
export default function MethodSection({ method }: { method: PrepMethod }) {
  return (
    <section
      id={method.id}
      className="scroll-mt-24 border-b-rule border-ink small:scroll-mt-32"
    >
      <div className="content-container grid gap-8 py-10 small:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] small:gap-12 small:py-14">
        <div className="relative aspect-[4/5] w-full self-start border-rule border-ink">
          <Image
            src={method.illustration.src}
            alt={method.illustration.alt}
            fill
            sizes="(min-width: 1024px) 40vw, 100vw"
            className="object-cover"
          />
        </div>
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Eyebrow>{TEMPERATURE_LABELS[method.temperature]}</Eyebrow>
            <h2 className="display text-4xl">{`${method.name} · ${method.gloss}`}</h2>
          </div>
          <p className="leading-relaxed text-ink-soft">{method.summary}</p>
          <p className="text-sm leading-relaxed text-ink-muted">{method.whenToDrink}</p>
          <PrepSteps steps={method.steps} />
          <ul className="flex flex-col gap-2 border-t-rule border-ink pt-4 text-sm leading-relaxed text-ink-soft">
            {method.tips.map((tip) => (
              <li key={tip} className="grid grid-cols-[1.25rem_1fr]">
                <span aria-hidden className="text-ink-muted">–</span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
          <p className="font-mono text-xs uppercase tracking-label text-ink">
            Best with: {method.bestWith}
          </p>
          <p>
            <LocalizedClientLink
              href={methodPath(method.id)}
              className="font-mono text-xs uppercase tracking-label text-ink underline underline-offset-4 hover:text-matcha-dark"
            >
              Full guide →
            </LocalizedClientLink>
          </p>
        </div>
      </div>
    </section>
  )
}
