import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createOrUpdateKlaviyoProfile, sendKlaviyoEvent } from "../utils/klaviyo"

export default async function klaviyoCustomerCreatedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  if (!process.env.KLAVIYO_API_KEY) {
    return
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [customer],
    } = await query.graph({
      entity: "customer",
      fields: ["id", "email", "first_name", "last_name", "phone"],
      filters: {
        id: data.id,
      },
    })

    if (!customer || !customer.email) {
      logger.warn(`[Klaviyo] Customer ${data.id} not found or missing email`)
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

    if (profileSynced) {
      await sendKlaviyoEvent({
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
      })
      logger.info(`[Klaviyo] Successfully synced new customer ${customer.email} to Klaviyo`)
    }
  } catch (error) {
    logger.error(`[Klaviyo] Error processing customer.created for ${data.id}:`, error as any)
  }
}

export const config: SubscriberConfig = {
  event: "customer.created",
}
