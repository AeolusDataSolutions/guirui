export default function PreparationClip({
  src,
  poster,
  label,
  caption,
  width,
  height,
}: {
  src: string
  poster: string
  label: string
  caption: string
  width: number
  height: number
}) {
  return (
    <details className="w-full max-w-md border-y border-mist">
      <summary className="cursor-pointer py-3 text-ink text-storefront-small">
        {label}
      </summary>
      <figure className="pb-4">
        <video
          controls
          playsInline
          preload="none"
          poster={poster}
          width={width}
          height={height}
          aria-label={label}
          className="h-auto max-w-full bg-ink"
        >
          <source src={src} type="video/mp4" />
        </video>
        <figcaption className="mt-2 text-sm text-ink-muted">{caption}</figcaption>
      </figure>
    </details>
  )
}
