/** Small right-aligned disclaimer below AI-generated editorial illustrations. */
export default function AiImageCaption({
  className = "",
}: {
  className?: string
}) {
  return (
    <p
      className={`mt-1.5 text-right text-[11px] leading-tight text-ink-muted ${className}`.trim()}
    >
      All images on this page are generated through AI.
    </p>
  )
}
