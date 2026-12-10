import type {
  MedusaResponse,
  MedusaStoreRequest,
} from "@medusajs/framework/http";
import {
  ContainerRegistrationKeys,
  MedusaError,
  QueryContext,
} from "@medusajs/framework/utils";
import { starterRefillSkus } from "../../../utils/retail-subscription-skus";
import { isWholesaleChannel } from "../../../utils/wholesale";

/** A regional quote is only available for published retail refill products. */
export async function GET(req: MedusaStoreRequest, res: MedusaResponse) {
  const { product_id, variant_id, region_id } = req.query;
  if (
    ![product_id, variant_id, region_id].every(
      (value) => typeof value === "string" && value.length,
    )
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "product_id, variant_id and region_id are required",
    );
  }
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const channelIds = req.publishable_key_context?.sales_channel_ids ?? [];
  const [{ data: variants }, { data: regions }, { data: channels }] =
    await Promise.all([
      query.graph({
        entity: "product_variant",
        fields: [
          "id",
          "sku",
          "product.id",
          "product.status",
          "product.sales_channels.id",
        ],
        filters: { id: [variant_id as string] },
      }),
      query.graph({
        entity: "region",
        fields: ["id", "currency_code", "countries.iso_2"],
        filters: { id: [region_id as string] },
      }),
      query.graph({
        entity: "sales_channel",
        fields: ["id", "metadata"],
        filters: { id: channelIds },
      }),
    ]);
  const variant = variants[0];
  const region = regions[0];
  const retailChannels = channels
    .filter((channel) => !isWholesaleChannel(channel))
    .map((channel) => channel.id);
  const currency = region?.currency_code?.toLowerCase();
  const country =
    currency === "usd" ? "us" : currency === "cad" ? "ca" : undefined;
  const refillSku = starterRefillSkus[variant?.sku ?? ""] ?? variant?.sku;
  // Refills renew as themselves; 12 Sticks renew as the same box; starter
  // tins renew as their matching refill through the map above.
  const validSku =
    refillSku === "GR-CM-R30" ||
    refillSku === "GR-HJ-R30" ||
    refillSku === "GR-CM-S12" ||
    refillSku === "GR-HJ-S12";
  const unavailable = () => {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Subscription quote unavailable",
    );
  };
  if (
    !channelIds.length ||
    !variant ||
    variant.product?.id !== product_id ||
    variant.product?.status !== "published" ||
    !variant.product?.sales_channels?.some(
      (channel) => !!channel && retailChannels.includes(channel.id),
    ) ||
    !country ||
    !region?.countries?.some(
      (entry) => entry?.iso_2?.toLowerCase() === country,
    ) ||
    !validSku ||
    (starterRefillSkus[variant.sku ?? ""] &&
      process.env.TIN_REFILL_SUBSCRIPTIONS_ENABLED !== "true")
  )
    unavailable();
  const { data: refills } = await query.graph({
    entity: "product_variant",
    fields: ["id", "sku", "product.id", "calculated_price.calculated_amount"],
    filters: { sku: [refillSku!] },
    context: {
      calculated_price: QueryContext({
        region_id: region_id as string,
        currency_code: currency!,
      }),
    },
  });
  const refill = refills[0];
  if (refills.length !== 1 || refill?.product?.id !== product_id) unavailable();
  const amount = Number(
    (refill as unknown as { calculated_price?: { calculated_amount?: number } })
      .calculated_price?.calculated_amount,
  );
  if (!Number.isFinite(amount) || amount <= 0) unavailable();
  const { data: offers } = await query.graph({
    entity: "plan_offer",
    fields: [
      "id",
      "scope",
      "allowed_frequencies",
      "discount_per_frequency",
      "rules",
    ],
    filters: { scope: "variant", variant_id: refill.id, is_enabled: true },
  });
  const offer = offers[0] as unknown as
    | {
        id: string;
        scope: string;
        allowed_frequencies?: { interval: string; value: number }[];
        discount_per_frequency?: {
          interval: string;
          value: number;
          discount_type: string;
          discount_value: number;
        }[];
        rules?: {
          minimum_cycles?: number;
          trial_enabled?: boolean;
          trial_days?: number;
        };
      }
    | undefined;
  const frequencies = offer?.allowed_frequencies ?? [];
  const discounts = offer?.discount_per_frequency ?? [];
  if (
    !offer ||
    !frequencies.length ||
    frequencies.some((f) => {
      const d = discounts.find(
        (entry) => entry.interval === f.interval && entry.value === f.value,
      );
      return (
        !d ||
        d.discount_type !== "percentage" ||
        !Number.isFinite(d.discount_value) ||
        d.discount_value < 0 ||
        d.discount_value > 100
      );
    })
  )
    unavailable();
  res.json({
    subscription_offer: {
      is_subscription_available: true,
      product_id,
      variant_id,
      source_offer_id: offer!.id,
      source_scope: offer!.scope,
      allowed_frequencies: frequencies.map((f) => {
        const d = discounts.find(
          (entry) => entry.interval === f.interval && entry.value === f.value,
        )!;
        return {
          frequency_interval: String(f.interval),
          frequency_value: f.value,
          label:
            f.value === 1
              ? `Every ${f.interval}`
              : `Every ${f.value} ${f.interval}s`,
          discount: { type: d.discount_type, value: d.discount_value },
        };
      }),
      discount_semantics: {
        has_frequency_specific_discounts: discounts.length > 0,
      },
      minimum_cycles: offer!.rules?.minimum_cycles ?? null,
      trial: offer!.rules
        ? {
            is_enabled: offer!.rules.trial_enabled,
            days: offer!.rules.trial_days ?? null,
          }
        : null,
    },
    // Only a starter tin renews as a different product the customer has not
    // bought yet, so only that offer needs the renewal shipping amount.
    renewal_shipping_required: refill.id !== variant.id,
    recurring_variant_id: refill.id,
    recurring_sku: refill.sku,
    recurring_unit_amount: amount,
    currency_code: currency,
  });
}
