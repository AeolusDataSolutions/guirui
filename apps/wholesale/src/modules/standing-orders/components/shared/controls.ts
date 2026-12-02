import type { Act, Status } from "./use-act"

/**
 * What each part of the standing order page gets to make changes and announce
 * them. `busy` is the key of the change in flight (null: none): that button
 * spins, and every control is disabled meanwhile.
 */
export type Controls = {
  act: Act
  busy: string | null
  status: Status | null
}
