export type RatingDistribution = { 1: number; 2: number; 3: number; 4: number; 5: number }

export type ReviewSummary = {
  average: number | null
  count: number
  distribution: RatingDistribution
}

const MIN_RATING = 1
const MAX_RATING = 5

function isValidRating(value: number): boolean {
  return (
    Number.isInteger(value) && value >= MIN_RATING && value <= MAX_RATING
  )
}

/**
 * Summarises star ratings. Values that are not integers in 1..5 are ignored,
 * so bad rows never skew the average. The average is rounded to one decimal
 * and is null when there are no valid ratings.
 */
export function reviewSummary(ratings: number[]): ReviewSummary {
  const valid = ratings.filter(isValidRating)
  const distribution: RatingDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }

  let total = 0
  for (const rating of valid) {
    total += rating
    distribution[rating as keyof RatingDistribution] += 1
  }

  const count = valid.length
  const average =
    count === 0 ? null : Math.round((total / count) * 10) / 10

  return { average, count, distribution }
}
