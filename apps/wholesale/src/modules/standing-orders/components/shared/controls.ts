import type { Act, Status } from "./use-act"

/** What each part of the standing order page gets to make changes and announce them. */
export type Controls = {
  act: Act
  pending: boolean
  status: Status | null
}
