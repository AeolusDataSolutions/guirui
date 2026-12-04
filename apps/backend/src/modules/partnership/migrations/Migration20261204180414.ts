import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261204180414 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "partnership_inquiry" ("id" text not null, "name" text not null, "email" text not null, "organization" text not null, "partnership_types" jsonb not null, "country" text check ("country" in ('US', 'CA', 'Other')) not null, "city" text null, "website_or_social" text null, "audience_reach" text not null, "timeline" text null, "message" text null, "status" text check ("status" in ('new', 'contacted', 'declined')) not null default 'new', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "partnership_inquiry_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_partnership_inquiry_deleted_at" ON "partnership_inquiry" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "partnership_inquiry" cascade;`);
  }

}
