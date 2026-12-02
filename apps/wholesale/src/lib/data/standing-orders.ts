"use server"

import { updateCart } from "@/lib/data/cart"
import {
  choiceToMetadata,
  REPEAT_DAYS,
  REPEAT_WEEKS,
  type RepeatChoice,
} from "@/lib/util/standing-order"

const isValidChoice = (choice: RepeatChoice): boolean =>
  REPEAT_WEEKS.some((weeks) => weeks === choice.weeks) &&
  REPEAT_DAYS.some((day) => day === choice.day)

/**
 * Stores the buyer's "repeat this order" choice on the cart, or removes it with
 * null. Medusa merges cart metadata by key, so the cart's other keys stay.
 * Call this only once the buyer has agreed to the terms.
 */
export async function saveRepeatChoice(choice: RepeatChoice | null) {
  if (choice && !isValidChoice(choice)) {
    throw new Error("Choose a cadence and a ship day that are offered.")
  }

  await updateCart({ metadata: choiceToMetadata(choice) })
}
