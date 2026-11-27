import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { StoreGetEmployeeParamsType } from "../../validators"

export const GET = async (
  req: MedusaRequest<StoreGetEmployeeParamsType>,
  res: MedusaResponse,
) => {
  const { id } = req.params
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data: employees, metadata } = await query.graph({
    entity: "employee",
    fields: req.queryConfig.fields,
    filters: {
      ...req.filterableFields,
      company_id: id,
    },
    pagination: req.queryConfig.pagination,
  })

  res.json({
    employees,
    count: metadata?.count,
    offset: metadata?.skip,
    limit: metadata?.take,
  })
}
