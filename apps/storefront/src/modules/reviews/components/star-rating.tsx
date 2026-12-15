import { clx } from "@modules/common/components/ui"
import { useId } from "react"

type StarRatingProps = {
  /** Average or single rating, 0 to 5. Halves are drawn with a clip. */
  value: number
  className?: string
  /** Star height and width in pixels. */
  size?: number
}

const STAR_PATH =
  "M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"

export const formatRating = (value: number): string =>
  value.toFixed(1)

/** Display-only stars. The group is one image for assistive tech. */
export default function StarRating({
  value,
  className,
  size = 16,
}: StarRatingProps) {
  const uid = useId()
  const clamped = Math.min(5, Math.max(0, value))
  const label = `${formatRating(clamped)} out of 5 stars`

  return (
    <span
      role="img"
      aria-label={label}
      className={clx("inline-flex items-center gap-0.5", className)}
      data-testid="star-rating"
    >
      {Array.from({ length: 5 }, (_, i) => {
        const fill = Math.min(1, Math.max(0, clamped - i))
        const clipId = `${uid}-star-${i}`
        return (
          <svg
            key={i}
            width={size}
            height={size}
            viewBox="0 0 24 24"
            aria-hidden="true"
            focusable="false"
          >
            <defs>
              <clipPath id={clipId}>
                <rect x="0" y="0" width={24 * fill} height="24" />
              </clipPath>
            </defs>
            <path d={STAR_PATH} className="fill-transparent stroke-mist-strong" strokeWidth="1.4" />
            {fill > 0 && (
              <path
                d={STAR_PATH}
                className="fill-matcha stroke-matcha"
                strokeWidth="0.6"
                clipPath={`url(#${clipId})`}
              />
            )}
          </svg>
        )
      })}
    </span>
  )
}
