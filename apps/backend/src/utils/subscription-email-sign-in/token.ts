import type { ConfigModule, MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  generateJwtToken,
} from "@medusajs/framework/utils"
import { assertSubscriptionSignInActorEligible } from "./identity"

export type CreateSubscriptionSignInTokenInput = {
  customerId: string
  authIdentityId: string
  email: string
}

/**
 * Signs the same claim shape Medusa's own auth routes use for a customer
 * emailpass sign-in. The token is generated here (not in a workflow step) so
 * it is never stored as a workflow execution result.
 */
export async function createSubscriptionSignInToken(
  container: MedusaContainer,
  input: CreateSubscriptionSignInTokenInput,
): Promise<string> {
  const { authIdentity, providerIdentity } =
    await assertSubscriptionSignInActorEligible(container, input)

  const config = container.resolve<ConfigModule>(
    ContainerRegistrationKeys.CONFIG_MODULE,
  )
  const http = config.projectConfig.http

  return generateJwtToken(
    {
      actor_id: input.customerId,
      actor_type: "customer",
      auth_identity_id: authIdentity.id,
      auth_provider: "emailpass",
      mfa_enabled: false,
      mfa_challenge_completed_at: null,
      app_metadata: {
        ...(authIdentity.app_metadata ?? {}),
        customer_id: input.customerId,
      },
      user_metadata: providerIdentity.user_metadata ?? {},
    },
    {
      secret: http.jwtSecret,
      expiresIn: http.jwtExpiresIn,
      jwtOptions: http.jwtOptions,
    },
  )
}
