import {
  IAuthModuleService,
  IUserModuleService,
} from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  generateJwtToken,
  Modules,
} from "@medusajs/framework/utils"

export const adminHeaders = {
  headers: {},
}

export const createAdminUser = async (adminHeaders, appContainer) => {
  const userModule: IUserModuleService = appContainer.resolve(Modules.USER)
  const authModule: IAuthModuleService = appContainer.resolve(Modules.AUTH)
  const user = await userModule.createUsers({
    first_name: "Admin",
    last_name: "User",
    email: "admin@medusa.js",
  })

  const authIdentity = await authModule.createAuthIdentities({
    provider_identities: [
      {
        provider: "emailpass",
        entity_id: "admin@medusa.js",
      },
    ],
    app_metadata: {
      user_id: user.id,
    },
  })

  // The server signs and verifies with the secret from medusa-config, which is
  // loaded before a spec's `env` option is applied, so read it from there.
  const { projectConfig } = appContainer.resolve(
    ContainerRegistrationKeys.CONFIG_MODULE
  )

  const token = generateJwtToken(
    {
      actor_id: user.id,
      actor_type: "user",
      auth_identity_id: authIdentity.id,
    },
    { secret: projectConfig.http.jwtSecret, expiresIn: "1d" }
  )

  adminHeaders.headers["authorization"] = `Bearer ${token}`

  return { user, authIdentity }
}

export const createStoreUser = async ({
  api,
  storeHeaders,
  email = "test@email.com",
}) => {
  const registerToken = (
    await api.post("/auth/customer/emailpass/register", {
      email,
      password: "password",
    })
  ).data.token

  const customer = (
    await api.post(
      "/store/customers",
      {
        email,
      },
      {
        headers: {
          ...storeHeaders.headers,
          Authorization: `Bearer ${registerToken}`,
        },
      },
    )
  ).data.customer

  const token = (
    await api.post("/auth/customer/emailpass", {
      email,
      password: "password",
    })
  ).data.token

  return { customer, token }
}
