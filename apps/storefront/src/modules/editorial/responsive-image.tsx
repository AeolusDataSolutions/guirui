import Image from "next/image"

import StoryPicture from "@modules/common/components/story-picture"

const mobileMedia = "(max-width: 767px)"

type Props = {
  src: string
  mobileSrc?: string
  alt: string
  sizes: string
  className: string
  priority?: boolean
  defer?: boolean
}

/** Use local crops on phones, including staging where CDN transforms are disabled. */
export default function ResponsiveImage({
  src,
  mobileSrc,
  alt,
  sizes,
  className,
  priority = false,
  defer = false,
}: Props) {
  if (!mobileSrc && !defer) {
    return (
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        className={className}
        priority={priority}
        fetchPriority={priority ? "high" : undefined}
      />
    )
  }

  const image = (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      className={className}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "low"}
    />
  )
  const source = mobileSrc && (
    <source type="image/avif" media={mobileMedia} srcSet={mobileSrc} />
  )

  if (defer && !priority) {
    return <StoryPicture>{source}{image}</StoryPicture>
  }

  // Next's priority preload would fetch the desktop fallback on phones too.
  return (
    <>
      {priority && mobileSrc && (
        <link
          rel="preload"
          as="image"
          type="image/avif"
          media={mobileMedia}
          href={mobileSrc}
          fetchPriority="high"
        />
      )}
      <picture>{source}{image}</picture>
    </>
  )
}
