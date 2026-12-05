import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import type { AdminUpdateAmbassadorApplicationType } from "../../../../modules/ambassador/utils/validators"
import { updateAmbassadorApplicationWorkflow } from "../../../../workflows/ambassador/update-ambassador-application"

export const POST = async (
  req: MedusaRequest<AdminUpdateAmbassadorApplicationType>,
  res: MedusaResponse
) => {
  const { result } = await updateAmbassadorApplicationWorkflow(req.scope).run({
    input: {
      id: req.params.id,
      status: req.validatedBody.status,
      ...(req.validatedBody.notify !== undefined ? { notify: req.validatedBody.notify } : {}),
    },
  })
  res.json({ application: result })
}
