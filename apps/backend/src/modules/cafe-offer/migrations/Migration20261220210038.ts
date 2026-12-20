import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261220210038 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "cafe_offer" drop constraint if exists "cafe_offer_token_unique";`);
    this.addSql(`create table if not exists "cafe_offer" ("id" text not null, "token" text not null, "external_id" text null, "country" text check ("country" in ('us', 'ca')) not null, "business_name" text not null, "address" text null, "city" text null, "state" text null, "zip" text null, "website_or_social" text null, "email" text not null, "expires_at" timestamptz not null, "company_id" text null, "claimed_at" timestamptz null, "promotion_id" text null, "promotion_code" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "cafe_offer_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cafe_offer_deleted_at" ON "cafe_offer" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_cafe_offer_token_unique" ON "cafe_offer" ("token") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cafe_offer_external_id" ON "cafe_offer" ("external_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_cafe_offer_company_id" ON "cafe_offer" ("company_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "cafe_offer" cascade;`);
  }

}
