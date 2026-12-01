/** Share of a tall section's scroll spent waiting before and after the movement. */
const HOLD = 0.08

/**
 * How far a tall section with a sticky child has been scrolled, from 0 (its top has
 * just reached the top of the viewport) to 1 (its bottom has reached the bottom),
 * with a short pause at both ends.
 */
export function scrollProgress(top: number, height: number, viewport: number): number {
  const distance = height - viewport
  if (distance <= 0) return 1
  const raw = -top / distance
  return Math.min(1, Math.max(0, (raw - HOLD) / (1 - 2 * HOLD)))
}
