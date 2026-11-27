import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  createOrUpdateKlaviyoProfile,
  dispatchKlaviyoEvent,
  isKlaviyoConfigured,
} from "../utils/klaviyo"

export default async function klaviyoCustomerCreatedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [customer],
    } = await query.graph({
      entity: "customer",
      fields: ["id", "email", "first_name", "last_name", "phone", "metadata"],
      filters: {
        id: data.id,
      },
    })

    if (!customer || !customer.email) {
      logger.warn(`[Klaviyo] Customer ${data.id} not found or missing email`)
      return
    }

    // Wholesale applicants get their own emails; keep them out of retail flows.
    if (customer.metadata?.signup_channel === "wholesale") {
      return
    }

    const profileSynced = await createOrUpdateKlaviyoProfile({
      email: customer.email,
      first_name: customer.first_name || undefined,
      last_name: customer.last_name || undefined,
      phone_number: customer.phone || undefined,
      properties: {
        medusa_customer_id: customer.id,
      },
    })

    // The profile sync only runs with a key. Without one the event is logged
    // instead of sent, so the local run still shows Created Account.
    if (profileSynced || !isKlaviyoConfigured()) {
      await dispatchKlaviyoEvent(
        {
          metricName: "Created Account",
          profile: {
            email: customer.email,
            first_name: customer.first_name || undefined,
            last_name: customer.last_name || undefined,
            phone_number: customer.phone || undefined,
          },
          properties: {
            CustomerId: customer.id,
          },
          uniqueId: customer.id,
        },
        logger
      )
      if (profileSynced) {
        logger.info(`[Klaviyo] Successfully synced new customer ${customer.email} to Klaviyo`)
      }
    }
  } catch (error) {
    logger.error(`[Klaviyo] Error processing customer.created for ${data.id}:`, error as any)
  }
}

export const config: SubscriberConfig = {
  event: "customer.created",
}
