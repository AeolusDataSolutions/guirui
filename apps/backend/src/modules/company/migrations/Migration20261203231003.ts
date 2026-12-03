import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261203231003 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "company" add column if not exists "rejected_at" timestamptz null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "company" drop column if exists "rejected_at";`);
  }

}
