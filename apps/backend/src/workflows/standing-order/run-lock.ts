import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { STANDING_ORDER_MODULE } from "../../modules/standing-order"
import type StandingOrderModuleService from "../../modules/standing-order/service"
import { OPEN_STATUSES } from "../../utils/standing-order/run-status"
import type { Run } from "./run-context"

/**
 * Seconds a second worker waits. Longer than any step of a run: a Stripe call is
 * cut off at 30 seconds, and placing an order waits at most 30 for its cart.
 */
const WAIT_SECONDS = 300

/**
 * Runs `job` while holding a run's lock, so two workers never work on the same
 * run at once.
 *
 * The Locking module here keeps its locks in memory (medusa-config.ts registers
 * no other provider), which covers one process and never expires while the job
 * runs. Production has a server and a worker, and a deploy can overlap two
 * workers, so a Postgres advisory lock is taken as well. It belongs to an open
 * transaction: it lasts as long as the job and is released if the process dies.
 * Nothing is written in that transaction, so every write of the job is visible
 * at once and survives a crash.
 *
 * Knex is used directly because a transaction opened through a module service
 * could pull the job's own writes into it.
 */
export async function whileRunLocked<T>(
  container: MedusaContainer,
  runId: string,
  job: () => Promise<T>,
): Promise<T> {
  const key = `standing-order-run-${runId}`
  const locking = container.resolve(Modules.LOCKING)
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  return locking.execute(
    key,
    () =>
      pg.transaction(async (trx) => {
        await trx.raw(`set local lock_timeout = '${WAIT_SECONDS}s'`)
        await trx.raw("set local idle_in_transaction_session_timeout = 0")
        await trx.raw("select pg_advisory_xact_lock(hashtextextended(?, 0))", [key])
        return job()
      }),
    { timeout: WAIT_SECONDS },
  ) as Promise<T>
}

/**
 * Runs `job` while holding the lock Medusa takes to complete a cart, so a
 * completion by Stripe's webhook is either over, and its order is final, or has
 * not started. Placing an order links it to the cart before the payment is
 * authorized and takes it back if that fails, so reading the link without this
 * lock could adopt an order that is about to disappear.
 */
export async function whileCartLocked<T>(
  container: MedusaContainer,
  cartId: string,
  job: () => Promise<T>,
): Promise<T> {
  const locking = container.resolve(Modules.LOCKING)
  return locking.execute(cartId, job, { timeout: WAIT_SECONDS }) as Promise<T>
}

/** Tries at locking every run of an order while new runs keep being planned. */
const MAX_LOCK_TRIES = 3

async function unfinishedRuns(container: MedusaContainer, orderId: string): Promise<Run[]> {
  const service: StandingOrderModuleService = container.resolve(STANDING_ORDER_MODULE)
  const runs = await service.listStandingOrderRuns(
    { standing_order_id: orderId, status: [...OPEN_STATUSES] } as never,
    { order: { id: "ASC" } },
  )
  return runs as unknown as Run[]
}

async function whileAllLocked<T>(
  container: MedusaContainer,
  runIds: readonly string[],
  job: () => Promise<T>,
): Promise<T> {
  const [first, ...rest] = runIds
  return first
    ? whileRunLocked(container, first, () => whileAllLocked(container, rest, job))
    : job()
}

/**
 * Runs `job` holding the lock of every run of a standing order that has not
 * ended, taken in id order, so no worker is reminding or charging any of them
 * until it is done. `job` gets those runs, read again once locked. A run
 * planned while the locks were awaited (a worker finishing the one before it)
 * is locked too, by trying again.
 *
 * The order's row lock, which `job` takes through the module service, always
 * comes after these locks, as it does for a worker, so the two never wait on
 * each other. `job` must not take a run's lock itself.
 */
export async function whileOrderRunsLocked<T>(
  container: MedusaContainer,
  orderId: string,
  job: (runs: Run[]) => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < MAX_LOCK_TRIES; attempt += 1) {
    const ids = (await unfinishedRuns(container, orderId)).map(({ id }) => id)
    const outcome = await whileAllLocked(container, ids, async () => {
      const runs = await unfinishedRuns(container, orderId)
      return runs.every(({ id }) => ids.includes(id)) ? { value: await job(runs) } : null
    })
    if (outcome) {
      return outcome.value
    }
  }
  throw new MedusaError(
    MedusaError.Types.CONFLICT,
    `The runs of standing order ${orderId} kept changing while they were locked.`,
  )
}
