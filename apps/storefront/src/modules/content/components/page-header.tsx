import { DisplayHeading, Eyebrow } from "@modules/common/components/label"
import Image from "next/image"

/** Shared header for content pages: eyebrow, display title, optional photo. */
export default function PageHeader({
  eyebrow,
  title,
  intro,
  image,
  imageAlt = "",
}: {
  eyebrow: string
  title: string
  intro?: React.ReactNode
  image?: string
  imageAlt?: string
}) {
  return (
    <header className="border-b-rule border-ink">
      {image && (
        <div className="relative h-[42vh] min-h-[280px] border-b-rule border-ink">
          <Image src={image} alt={imageAlt} fill priority sizes="100vw" className="object-cover" />
        </div>
      )}
      <div className="content-container py-12 small:py-16 grid small:grid-cols-2 gap-6 items-end">
        <div className="flex flex-col gap-3">
          <Eyebrow>{eyebrow}</Eyebrow>
          <DisplayHeading as="h1" className="text-6xl small:text-7xl">
            {title}
          </DisplayHeading>
        </div>
        {intro && <div className="text-ink-soft leading-relaxed max-w-xl">{intro}</div>}
      </div>
    </header>
  )
}

/** A two-column ruled row: label on the left, prose on the right. */
export function ContentRow({
  label,
  title,
  children,
}: {
  label: string
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="border-b-rule border-ink">
      <div className="content-container py-10 small:py-14 grid small:grid-cols-[1fr_2fr] gap-6">
        <div className="flex flex-col gap-2">
          <Eyebrow>{label}</Eyebrow>
          <h2 className="display text-4xl">{title}</h2>
        </div>
        <div className="flex flex-col gap-4 text-ink-soft leading-relaxed max-w-2xl">
          {children}
        </div>
      </div>
    </section>
  )
}
