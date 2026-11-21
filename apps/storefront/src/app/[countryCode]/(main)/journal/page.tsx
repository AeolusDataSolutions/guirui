import { Metadata } from "next"

import { brand } from "@lib/brand"
import { canonicalUrl } from "@lib/util/seo"
import { Eyebrow } from "@modules/common/components/label"
import PageHeader from "@modules/content/components/page-header"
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
    title: "Guizhou matcha: a new name from an old tea province",
    blurb: "Why the high, misty mountains of Guizhou suit shade-grown tea.",
  },
  {
    title: "Chinese and Japanese matcha, side by side",
    blurb: "Where whisked tea began, how it travelled, and how they taste today.",
  },
  {
    title: "Latte grade or ceremonial grade?",
    blurb: "What the grades on our ladder mean, and when the cheaper one is the better choice.",
  },
  {
    title: "How to whisk matcha without lumps",
    blurb: "Sifting, water temperature and the W-shaped whisk, step by step.",
  },
]

export default function JournalPage() {
  return (
    <>
      <PageHeader
        eyebrow="Journal"
        title="Notes from the mountain"
        intro={<p>Stories about the farm, the grades and how to brew them. The first pieces are on their way.</p>}
      />
      <section className="border-b-rule border-ink">
        <ul className="grid small:grid-cols-2 gap-[1.5px] bg-ink">
          {UPCOMING.map((post) => (
            <li key={post.title} className="bg-paper p-8 flex flex-col gap-3">
              <Eyebrow>Coming soon</Eyebrow>
              <h2 className="display text-3xl">{post.title}</h2>
              <p className="text-sm text-ink-soft">{post.blurb}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="content-container py-12 max-w-xl">
        <Eyebrow className="mb-3">Get new stories by email</Eyebrow>
        <NewsletterForm source="Journal" />
      </section>
    </>
  )
}
