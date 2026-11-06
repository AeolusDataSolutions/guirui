import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261105061316 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "product_review" drop constraint if exists "product_review_order_id_product_id_unique";`);
    this.addSql(`create table if not exists "order_help_request" ("id" text not null, "order_id" text not null, "customer_id" text null, "email" text not null, "reason" text check ("reason" in ('damaged', 'wrong_item', 'lost', 'other')) not null, "item_ids" jsonb not null, "note" text not null, "photo_file_ids" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "order_help_request_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_help_request_order_id" ON "order_help_request" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_help_request_deleted_at" ON "order_help_request" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "product_review" ("id" text not null, "product_id" text not null, "variant_id" text null, "order_id" text not null, "customer_id" text null, "email" text not null, "display_name" text not null, "rating" integer not null, "title" text null, "body" text null, "private_feedback" text null, "status" text check ("status" in ('pending', 'approved', 'rejected')) not null default 'pending', "reject_reason" text null, "verified_purchase" boolean not null default false, "reply_body" text null, "replied_at" timestamptz null, "published_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "product_review_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_product_review_deleted_at" ON "product_review" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_product_review_order_id_product_id_unique" ON "product_review" ("order_id", "product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_product_review_product_id_status" ON "product_review" ("product_id", "status") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "order_help_request" cascade;`);

    this.addSql(`drop table if exists "product_review" cascade;`);
  }

}
