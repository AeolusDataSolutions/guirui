import { MedusaContainer } from "@medusajs/framework"
import seedGuiruiMatcha from "../scripts/seed-guirui-matcha"

/**
 * Catalog v2: 01-05 matcha and 06 Ember in tins and pouches, the Flight, the
 * Whisk & Bowl Set, the Ritual Starter and Tin + Refill kits and the TRIO
 * promotion. Replaces the earlier sample-pouch catalog.
 *
 * Runs once per database during `medusa db:migrate`, which the deploy's
 * migrator container runs automatically. Ship later catalog changes as a new
 * `release-YYYY-MM-DD-<name>.ts` script; names sort after initial-data-seed.
 */
export default async function releaseCatalogV2({
  container,
}: {
  container: MedusaContainer
}) {
  await seedGuiruiMatcha({ container, args: [] })
}
