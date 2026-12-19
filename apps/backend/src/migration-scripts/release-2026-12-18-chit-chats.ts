import type { MedusaContainer } from "@medusajs/framework/types"
import { setupChitChats } from "../scripts/chit-chats-setup"

/**
 * Release 2026-12-18 (LEON-547): Chit Chats labels for Canada and US orders.
 * Links the Chit Chats provider to the warehouse, creates its hidden staff
 * shipping option per shipping profile, and fills the customs code and origin
 * on matcha and hojicha products where empty. Needs no credentials; safe to
 * run again.
 */
export default async function releaseChitChats({ container }: { container: MedusaContainer }) {
  await setupChitChats(container)
}
