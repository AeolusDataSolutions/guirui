import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261207210000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "company" add column if not exists "inquiry_types" jsonb null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "company" drop column if exists "inquiry_types";`);
  }

}
