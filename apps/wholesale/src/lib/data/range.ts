import "server-only"

import { sdk } from "@/lib/config"

export type RangeItem = {
  title: string
  handle: string
  use: string | null
  summary: string | null
  image: string | null
}

export type Range = { range: RangeItem[]; has_samples: boolean }

const EMPTY_RANGE: Range = { range: [], has_samples: false }

const RANGE_REVALIDATE_SECONDS = 300

/** The public overview of the range: no prices, stock or specifications. */
export const listRange = (): Promise<Range> =>
  sdk.client
    .fetch<Range>("/store/wholesale/range", {
      next: { revalidate: RANGE_REVALIDATE_SECONDS },
    })
    .catch((error: unknown) => {
      console.error("Could not load the wholesale range", error)
      return EMPTY_RANGE
    })
