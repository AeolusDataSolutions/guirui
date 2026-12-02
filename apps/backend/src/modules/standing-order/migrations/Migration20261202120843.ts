import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261202120843 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_standing_order_run_order_id" ON "standing_order_run" ("order_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_standing_order_run_order_id";`);
  }

}
