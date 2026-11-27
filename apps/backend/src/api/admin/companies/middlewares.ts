import {
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import type { MiddlewareRoute } from "@medusajs/framework/http"
import {
  adminApprovalSettingsQueryConfig,
  adminCompanyQueryConfig,
  adminEmployeeQueryConfig,
} from "./query-config"
import {
  AdminApproveCompany,
  AdminCreateCompany,
  AdminGetApprovalSettingsParams,
  AdminGetCompanyParams,
  AdminGetEmployeeParams,
  AdminListCompaniesParams,
  AdminReinstateCompany,
  AdminRejectCompany,
  AdminSuspendCompany,
  AdminUpdateApprovalSettings,
  AdminUpdateCompany,
} from "./validators"

export const adminCompaniesMiddlewares: MiddlewareRoute[] = [
  /* Companies Middlewares */
  {
    method: ["GET"],
    matcher: "/admin/companies",
    middlewares: [
      validateAndTransformQuery(
        AdminListCompaniesParams,
        adminCompanyQueryConfig.list,
      ),
    ],
  },
  {
    method: ["POST"],
    matcher: "/admin/companies",
    middlewares: [
      validateAndTransformBody(AdminCreateCompany),
      validateAndTransformQuery(
        AdminGetCompanyParams,
        adminCompanyQueryConfig.retrieve,
      ),
    ],
  },
  {
    method: ["GET"],
    matcher: "/admin/companies/:id",
    middlewares: [
      validateAndTransformQuery(
        AdminGetCompanyParams,
        adminCompanyQueryConfig.retrieve,
      ),
    ],
  },
  {
    method: ["POST"],
    matcher: "/admin/companies/:id",
    middlewares: [
      validateAndTransformBody(AdminUpdateCompany),
      validateAndTransformQuery(
        AdminGetCompanyParams,
        adminCompanyQueryConfig.retrieve,
      ),
    ],
  },

  /* Wholesale status actions */
  ...(
    [
      ["approve", AdminApproveCompany],
      ["reject", AdminRejectCompany],
      ["suspend", AdminSuspendCompany],
      ["reinstate", AdminReinstateCompany],
    ] as const
  ).map(
    ([action, schema]): MiddlewareRoute => ({
      method: ["POST"],
      matcher: `/admin/companies/:id/${action}`,
      middlewares: [
        validateAndTransformBody(schema),
        validateAndTransformQuery(
          AdminGetCompanyParams,
          adminCompanyQueryConfig.retrieve,
        ),
      ],
    }),
  ),

  /* Employees Middlewares */
  {
    method: ["GET"],
    matcher: "/admin/companies/:id/employees",
    middlewares: [
      validateAndTransformQuery(
        AdminGetEmployeeParams,
        adminEmployeeQueryConfig.list,
      ),
    ],
  },
  {
    method: ["GET"],
    matcher: "/admin/companies/:id/employees/:employeeId",
    middlewares: [
      validateAndTransformQuery(
        AdminGetEmployeeParams,
        adminEmployeeQueryConfig.retrieve,
      ),
    ],
  },
  /* Approval Settings Middlewares */
  {
    method: ["POST"],
    matcher: "/admin/companies/:id/approval-settings",
    middlewares: [
      validateAndTransformBody(AdminUpdateApprovalSettings),
      validateAndTransformQuery(
        AdminGetApprovalSettingsParams,
        adminApprovalSettingsQueryConfig.retrieve,
      ),
    ],
  },
]
