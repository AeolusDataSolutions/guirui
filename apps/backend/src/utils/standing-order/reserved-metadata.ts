/**
 * Cart metadata keys with this prefix are written only by the standing order
 * worker (for example `standing_order_run_id`). The store API strips them, so a
 * buyer cannot forge a link to a run. `standing_order` itself, the buyer's
 * "repeat this order" choice, does not match and stays allowed.
 */
export const STANDING_ORDER_RESERVED_METADATA_PREFIX = "standing_order_run"
