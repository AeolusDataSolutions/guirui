import { Eyebrow } from "@modules/common/components/label"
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
    <header className="border-b border-mist">
      {image && (
        <div className="relative h-[42vh] min-h-[280px]">
          <Image src={image} alt={imageAlt} fill priority sizes="100vw" className="object-cover" />
        </div>
      )}
      <div className="content-container grid items-end gap-6 py-12 small:grid-cols-2 small:gap-16 small:py-20">
        <div className="flex flex-col gap-3">
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1 className="editorial-heading text-4xl small:text-6xl">
            {title}
          </h1>
        </div>
        {intro && <div className="max-w-lg leading-relaxed text-ink-soft">{intro}</div>}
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
    <section className="border-b border-mist">
      <div className="content-container grid gap-6 py-10 small:grid-cols-[1fr_2fr] small:gap-16 small:py-14">
        <div className="flex flex-col gap-2">
          <Eyebrow>{label}</Eyebrow>
          <h2 className="editorial-heading text-3xl small:text-4xl">{title}</h2>
        </div>
        <div className="flex flex-col gap-4 text-ink-soft leading-relaxed max-w-2xl">
          {children}
        </div>
      </div>
    </section>
  )
}
