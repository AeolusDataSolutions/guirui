import { Metadata } from "next"

import { brand } from "@lib/brand"
import { canonicalUrl } from "@lib/util/seo"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Eyebrow } from "@modules/common/components/label"
import { EditorialTitleHeader } from "@modules/editorial/editorial-header"
import NewsletterForm from "@modules/marketing/components/newsletter-form"

export const metadata: Metadata = {
  title: `Journal | ${brand.name}`,
  description:
    "Notes from Fanjing Mountain: matcha grades, brewing, Guizhou tea history and the harvest calendar.",
  alternates: { canonical: canonicalUrl("/journal") },
}

/** Planned articles. Each becomes a page under /journal/[slug] once written. */
const UPCOMING = [
  {
    number: "Note 01",
    title: "Guizhou matcha: a new name from an old tea province",
    blurb: "Why the high, misty mountains of Guizhou suit shade-grown tea.",
    href: "/origin",
    linkLabel: "Explore Fanjing Mountain",
  },
  {
    number: "Note 02",
    title: "Chinese and Japanese matcha, side by side",
    blurb:
      "Where whisked tea began, how it travelled, and how they taste today.",
    href: "/quality",
    linkLabel: "See how ours is made",
  },
  {
    number: "Note 03",
    title: "Latte grade or ceremonial grade?",
    blurb:
      "What the grades on our ladder mean, and when the cheaper one is the better choice.",
    href: "/find-your-matcha",
    linkLabel: "Find your grade",
  },
  {
    number: "Note 04",
    title: "How to whisk matcha without lumps",
    blurb:
      "Sifting, water temperature and the W-shaped whisk, step by step.",
    href: "/brew",
    linkLabel: "Read the brew guide",
  },
]

export default function JournalPage() {
  return (
    <>
      <EditorialTitleHeader
        eyebrow="Journal"
        title="Notes from the mountain"
        intro={
          <p>
            Stories about the farm, the grades and how to brew them. The first
            pieces are on their way.
          </p>
        }
      />

      <section
        aria-label="Forthcoming journal notes"
        className="border-b border-mist bg-paper"
      >
        <div className="content-container py-12 small:py-20">
          <ul className="grid small:grid-cols-2 gap-6 small:gap-8">
            {UPCOMING.map((post) => (
              <li
                key={post.title}
                className="bg-paper-light border border-mist p-7 small:p-10 flex flex-col gap-4"
              >
                <div className="flex items-center justify-between gap-4 border-b border-mist pb-3">
                  <Eyebrow>{post.number}</Eyebrow>
                  <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                    Coming soon
                  </span>
                </div>
                <h2 className="editorial-heading text-2xl xsmall:text-3xl leading-[1.15]">
                  {post.title}
                </h2>
                <p className="max-w-[440px] text-base text-ink-soft leading-relaxed">
                  {post.blurb}
                </p>
                <div className="mt-auto pt-4 border-t border-mist">
                  <LocalizedClientLink
                    href={post.href}
                    className="group inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-ink transition-colors hover:text-matcha"
                  >
                    <span>{post.linkLabel}</span>
                    <span
                      aria-hidden
                      className="transition-transform duration-300 group-hover:translate-x-1"
                    >
                      →
                    </span>
                  </LocalizedClientLink>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-b border-mist bg-paper-deep/55">
        <div className="content-container py-14 small:py-20 grid small:grid-cols-12 gap-8 items-center">
          <div className="small:col-span-5 flex flex-col gap-3 max-w-[440px]">
            <Eyebrow>Harvest diary</Eyebrow>
            <h2 className="editorial-heading text-3xl xsmall:text-4xl leading-[1.1]">
              Get new stories by email
            </h2>
            <p className="text-sm small:text-base text-ink-soft leading-relaxed">
              We send field notes as the spring harvest unfolds — no filler
              between seasons.
            </p>
          </div>
          <div className="small:col-span-7 max-w-[480px] w-full">
            <NewsletterForm source="Journal" />
          </div>
        </div>
      </section>
    </>
  )
}
