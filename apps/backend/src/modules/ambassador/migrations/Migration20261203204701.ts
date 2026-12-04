import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261203204701 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "ambassador" drop constraint if exists "ambassador_code_unique";`);
    this.addSql(`create table if not exists "ambassador" ("id" text not null, "name" text not null, "email" text not null, "country" text check ("country" in ('US', 'CA')) not null, "code" text not null, "promotion_id" text not null, "payout_email" text null, "status" text check ("status" in ('active', 'ended')) not null default 'active', "notes" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ambassador_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ambassador_promotion_id" ON "ambassador" ("promotion_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ambassador_deleted_at" ON "ambassador" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_ambassador_code_unique" ON "ambassador" ("code") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "ambassador_application" ("id" text not null, "name" text not null, "email" text not null, "country" text check ("country" in ('US', 'CA')) not null, "where_you_share" text not null, "message" text null, "status" text check ("status" in ('new', 'invited', 'declined')) not null default 'new', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ambassador_application_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ambassador_application_deleted_at" ON "ambassador_application" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "ambassador_payout" ("id" text not null, "ambassador_id" text not null, "period" text not null, "amount" numeric not null, "currency_code" text not null, "paid_at" timestamptz not null, "reference" text null, "raw_amount" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ambassador_payout_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ambassador_payout_ambassador_id" ON "ambassador_payout" ("ambassador_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ambassador_payout_deleted_at" ON "ambassador_payout" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "ambassador" cascade;`);

    this.addSql(`drop table if exists "ambassador_application" cascade;`);

    this.addSql(`drop table if exists "ambassador_payout" cascade;`);
  }

}
