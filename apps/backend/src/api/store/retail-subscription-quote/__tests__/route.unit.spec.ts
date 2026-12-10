import { GET } from "../route";

describe("retail subscription quote", () => {
  const old = process.env.TIN_REFILL_SUBSCRIPTIONS_ENABLED;
  afterEach(() => {
    process.env.TIN_REFILL_SUBSCRIPTIONS_ENABLED = old;
  });
  const run = async (
    overrides: Record<string, unknown> = {},
    renewalOverrides: Record<string, unknown> = {},
    variantId = "tin",
  ) => {
    const graph = jest.fn(async ({ entity }: { entity: string }) => {
      if (entity === "region")
        return {
          data: [
            { id: "reg", currency_code: "usd", countries: [{ iso_2: "us" }] },
          ],
        };
      if (entity === "sales_channel")
        return { data: [{ id: "sc", metadata: {} }] };
      if (entity === "plan_offer")
        return {
          data: [
            {
              id: "offer",
              scope: "variant",
              allowed_frequencies: [{ interval: "month", value: 1 }],
              discount_per_frequency: [
                {
                  interval: "month",
                  value: 1,
                  discount_type: "percentage",
                  discount_value: 10,
                },
              ],
            },
          ],
        };
      if (
        entity === "product_variant" &&
        graph.mock.calls.filter(([q]) => q.entity === "product_variant")
          .length === 1
      )
        return {
          data: [
            {
              id: "tin",
              sku: "GR-CM-T30",
              product: {
                id: "prod",
                status: "published",
                sales_channels: [{ id: "sc" }],
              },
              ...overrides,
            },
          ],
        };
      return {
        data: [
          {
            id: "refill",
            sku: "GR-CM-R30",
            product: { id: "prod" },
            calculated_price: { calculated_amount: 30 },
            ...renewalOverrides,
          },
        ],
      };
    });
    const json = jest.fn();
    const req = {
      query: { product_id: "prod", variant_id: variantId, region_id: "reg" },
      publishable_key_context: { sales_channel_ids: ["sc"] },
      scope: { resolve: () => ({ graph }) },
    };
    await GET(req as never, { json } as never);
    return json.mock.calls[0][0];
  };
  it("quotes the refill price and offer for an enabled tin", async () => {
    process.env.TIN_REFILL_SUBSCRIPTIONS_ENABLED = "true";
    expect(await run()).toMatchObject({
      recurring_variant_id: "refill",
      recurring_sku: "GR-CM-R30",
      recurring_unit_amount: 30,
      currency_code: "usd",
      subscription_offer: { source_offer_id: "offer", variant_id: "tin" },
    });
  });
  it("quotes a 12 Sticks subscription against itself", async () => {
    process.env.TIN_REFILL_SUBSCRIPTIONS_ENABLED = "false";
    expect(
      await run(
        { id: "sticks", sku: "GR-CM-S12" },
        { id: "sticks", sku: "GR-CM-S12" },
        "sticks",
      ),
    ).toMatchObject({
      recurring_variant_id: "sticks",
      recurring_sku: "GR-CM-S12",
      renewal_shipping_required: false,
      subscription_offer: { variant_id: "sticks" },
    });
  });
  it("does not expose a tin quote while the switch is off", async () => {
    process.env.TIN_REFILL_SUBSCRIPTIONS_ENABLED = "false";
    await expect(run()).rejects.toThrow("Subscription quote unavailable");
  });
  it("does not expose unpublished products", async () => {
    process.env.TIN_REFILL_SUBSCRIPTIONS_ENABLED = "true";
    await expect(
      run({
        product: {
          id: "prod",
          status: "draft",
          sales_channels: [{ id: "sc" }],
        },
      }),
    ).rejects.toThrow("Subscription quote unavailable");
  });
});
