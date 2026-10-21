# Faire Wholesale Channel Interoperability Architecture

## 1. Overview & Business Context

The direct-to-consumer (DTC) storefront serves individual retail consumers, while wholesale operations continue to operate on Faire. Although Faire is decoupled from the storefront user experience, physical inventory may be shared across both sales channels.

This document outlines the adapter-based integration pattern for future inventory synchronization and order reconciliation without modifying core storefront components.

---

## 2. Inventory Authority & System of Record

### 2.1 Single Source of Truth (SSOT) Model
To prevent overselling and race conditions:
- **Medusa v2 as the Central Inventory Coordinator**:
  - Medusa's multi-location inventory engine (`@medusajs/inventory` and `@medusajs/stock-location`) tracks absolute physical on-hand stock and reserved stock.
  - Dedicated stock allocations are defined per sales channel:
    - `sales_channel_dtc`: Dedicated allocation or dynamic pool for retail buyers.
    - `sales_channel_faire`: Reserved wholesale stock or shared warehouse inventory pool.
- **Faire as Channel Consumer**:
  - Faire does not dictate stock numbers directly; inventory adjustments on Faire are reconciled into Medusa via webhooks or polling.

---

## 3. SKU Mapping Strategy

### 3.1 Identifier Parity
Every sellable variant must maintain strict 1-to-1 or composite SKU alignment:

| Product Variant | Medusa SKU (`variant.sku`) | Faire SKU (`product_variant.sku`) | Mapping Rule |
| :--- | :--- | :--- | :--- |
| **Unit Product (e.g. 50g Matcha Tin)** | `LIB-MAT-50G` | `LIB-MAT-50G` | Exact string match on canonical SKU |
| **Wholesale Case Pack (e.g. Case of 12)** | `LIB-MAT-50G-CASE12` | `LIB-MAT-50G-CS12` | Mapped via variant metadata or custom link module |

### 3.2 Metadata Link Architecture
In Medusa v2, an external integration module (`faire-integration-module`) maps Faire IDs to Medusa inventory items without polluting product models:

```typescript
// Custom Link Definition
export default defineLink(
  ProductVariantModule.linkable.productVariant,
  FaireModule.linkable.faireProductVariant
)
```

---

## 4. Synchronization Workflows

```mermaid
sequenceDiagram
    autonumber
    participant Faire as Faire Marketplace
    participant Adapter as Faire Sync Adapter (Medusa Worker)
    participant Queue as Redis Job Queue
    participant Medusa as Medusa Inventory Engine
    participant Storefront as DTC Next.js Store

    rect rgb(240, 248, 255)
    Note over Faire,Storefront: Wholesale Purchase on Faire
    Faire->>Adapter: Webhook: ORDER_CREATED
    Adapter->>Queue: Push "process-faire-order" (Idempotency Key)
    Queue->>Medusa: Reserve/Deduct Inventory (SKU)
    Medusa-->>Storefront: Stock count decreases immediately in real time
    end

    rect rgb(255, 250, 240)
    Note over Storefront,Faire: DTC Retail Purchase on Storefront
    Storefront->>Medusa: Complete Checkout & Place Order
    Medusa->>Queue: Emit "inventory.level.updated"
    Queue->>Adapter: Trigger Faire Inventory Sync Job
    Adapter->>Faire: PATCH /api/v2/products/variants/inventory
    Faire-->>Adapter: 200 OK (Stock Adjusted)
    end
```

---

## 5. Resilience, Idempotency & Error Handling

1. **Idempotency**:
   - Every Faire order webhook event provides an immutable `order_id`. The integration records processed event IDs in an `idempotency_keys` table.
   - Duplicate deliveries from Faire webhooks result in early `200 OK` responses without double-decrementing stock.
2. **Exponential Backoff & Retries**:
   - Network timeouts when communicating with Faire's API use exponential backoff (e.g. 1s, 5s, 30s, 5m, 1h) powered by BullMQ on Redis.
3. **Reconciliation Cron Job**:
   - A nightly scheduled job (`faire-inventory-reconciliation`) compares on-hand quantities between Medusa and Faire, alerting operators of discrepancies over a threshold.

---

## 6. Required Credentials & API Permissions

When activating the live Faire integration:
- **Faire Developer Account**: Partner API key and App Secret.
- **Faire Permissions Scope**:
  - `READ_ORDERS`, `WRITE_ORDERS` (for order ingestion and fulfillment tracking).
  - `READ_PRODUCTS`, `WRITE_PRODUCTS` (for updating variant stock levels).
- **Webhook Endpoint**: `POST https://api.yourbrand.com/hooks/faire/events` secured with HMAC SHA256 header validation.
