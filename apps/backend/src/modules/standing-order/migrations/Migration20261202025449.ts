import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261202025449 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "standing_order_run" add column if not exists "told_lines" jsonb null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "standing_order_run" drop column if exists "told_lines";`);
  }

}
