import { asValue } from "@medusajs/framework/awilix"
import {
  createMedusaContainer,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { resolveApplicantStep } from "../steps/resolve-applicant"

const resolveApplicant = createWorkflow(
  "unit-test-resolve-applicant",
  function (input: { auth_identity_id: string; submitted_email: string }) {
    return new WorkflowResponse(resolveApplicantStep(input))
  },
)

it("rejects a submitted email that differs from a new applicant's emailpass identity", async () => {
  const container = createMedusaContainer()
  container.register(
    Modules.AUTH,
    asValue({
      retrieveAuthIdentity: jest.fn().mockResolvedValue({
        app_metadata: {},
        provider_identities: [
          { provider: "emailpass", entity_id: "account@example.com" },
        ],
      }),
    }),
  )

  await expect(
    resolveApplicant(container).run({
      input: {
        auth_identity_id: "authid_applicant",
        submitted_email: "different@example.com",
      },
    }),
  ).rejects.toMatchObject({
    type: MedusaError.Types.INVALID_DATA,
    message: "The email must match the account you signed up with.",
  })
})
