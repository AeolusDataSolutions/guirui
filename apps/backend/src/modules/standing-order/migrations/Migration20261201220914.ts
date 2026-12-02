import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261201220914 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "standing_order_run" drop constraint if exists "standing_order_run_standing_order_id_ship_on_unique";`);
    this.addSql(`alter table if exists "standing_order" drop constraint if exists "standing_order_source_order_id_unique";`);
    this.addSql(`create table if not exists "standing_order" ("id" text not null, "customer_id" text not null, "company_id" text not null, "source_order_id" text not null, "region_id" text not null, "currency_code" text not null, "status" text check ("status" in ('active', 'paused', 'canceled')) not null default 'active', "paused_reason" text null, "cadence_weeks" integer not null, "ship_day" integer not null, "next_ship_on" text null, "skip_next" boolean not null default false, "shipping_address" jsonb not null, "provider_id" text not null, "payment_method_id" text null, "card_brand" text null, "card_last4" text null, "consent_version" text not null, "consented_at" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "standing_order_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_standing_order_customer_id" ON "standing_order" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_standing_order_company_id" ON "standing_order" ("company_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_standing_order_deleted_at" ON "standing_order" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_standing_order_source_order_id_unique" ON "standing_order" ("source_order_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "standing_order_item" ("id" text not null, "variant_id" text not null, "quantity" integer not null, "held_amount" numeric null, "held_until" text null, "standing_order_id" text not null, "raw_held_amount" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "standing_order_item_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_standing_order_item_standing_order_id" ON "standing_order_item" ("standing_order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_standing_order_item_deleted_at" ON "standing_order_item" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "standing_order_run" ("id" text not null, "ship_on" text not null, "status" text check ("status" in ('scheduled', 'reminded', 'processing', 'succeeded', 'held', 'failed', 'skipped', 'needs_attention')) not null default 'scheduled', "told_amount" numeric null, "reminded_at" timestamptz null, "attempt" integer not null default 1, "confirmed_attempt" integer not null default 0, "retry_on" text null, "cart_id" text null, "payment_session_id" text null, "payment_intent_id" text null, "completion_attempts" integer not null default 0, "last_completion_at" timestamptz null, "refunded_at" timestamptz null, "order_id" text null, "last_error" text null, "standing_order_id" text not null, "raw_told_amount" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "standing_order_run_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_standing_order_run_standing_order_id" ON "standing_order_run" ("standing_order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_standing_order_run_deleted_at" ON "standing_order_run" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_standing_order_run_standing_order_id_ship_on_unique" ON "standing_order_run" ("standing_order_id", "ship_on") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_standing_order_run_status_ship_on" ON "standing_order_run" ("status", "ship_on") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_standing_order_run_retry_on" ON "standing_order_run" ("retry_on") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "standing_order_item" add constraint "standing_order_item_standing_order_id_foreign" foreign key ("standing_order_id") references "standing_order" ("id") on update cascade on delete cascade;`);

    this.addSql(`alter table if exists "standing_order_run" add constraint "standing_order_run_standing_order_id_foreign" foreign key ("standing_order_id") references "standing_order" ("id") on update cascade on delete cascade;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "standing_order_item" drop constraint if exists "standing_order_item_standing_order_id_foreign";`);

    this.addSql(`alter table if exists "standing_order_run" drop constraint if exists "standing_order_run_standing_order_id_foreign";`);

    this.addSql(`drop table if exists "standing_order" cascade;`);

    this.addSql(`drop table if exists "standing_order_item" cascade;`);

    this.addSql(`drop table if exists "standing_order_run" cascade;`);
  }

}
