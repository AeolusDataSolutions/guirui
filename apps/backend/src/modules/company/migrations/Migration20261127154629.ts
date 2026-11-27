import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261127154629 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "company" add column if not exists "status" text check ("status" in ('pending', 'approved', 'rejected', 'suspended')) not null default 'pending', add column if not exists "business_type" text check ("business_type" in ('cafe', 'shop', 'other')) null, add column if not exists "website_or_social" text null, add column if not exists "expected_monthly_volume" text null, add column if not exists "us_ein" text null, add column if not exists "ca_gst_hst_number" text null, add column if not exists "resale_certificate_file_id" text null, add column if not exists "tax_exempt" boolean not null default false, add column if not exists "approved_at" timestamptz null, add column if not exists "approved_by" text null, add column if not exists "notes" text null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "company" drop column if exists "status", drop column if exists "business_type", drop column if exists "website_or_social", drop column if exists "expected_monthly_volume", drop column if exists "us_ein", drop column if exists "ca_gst_hst_number", drop column if exists "resale_certificate_file_id", drop column if exists "tax_exempt", drop column if exists "approved_at", drop column if exists "approved_by", drop column if exists "notes";`);
  }

}
