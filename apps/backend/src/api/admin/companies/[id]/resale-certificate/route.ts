import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { COMPANY_MODULE } from "../../../../../modules/company"
import type { ICompanyModuleService } from "../../../../../types"
import { resaleCertificateContentType } from "../../../../../utils/resale-certificate-input"

/**
 * Streams a company's resale certificate to staff. Admin routes require an
 * authenticated user by default. The file is the one stored on the company, so
 * file ids cannot be probed. A company with no certificate answers 404.
 */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const { id } = req.params as { id: string }
  const companies = req.scope.resolve<ICompanyModuleService>(COMPANY_MODULE)
  const files = req.scope.resolve(Modules.FILE)

  const company = await companies.retrieveCompany(id)
  const fileId = company.resale_certificate_file_id
  if (!fileId) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "This company has no resale certificate",
    )
  }

  const file = await files.retrieveFile(fileId)
  const stream = await files.getDownloadStream(fileId)

  res.setHeader("Content-Type", resaleCertificateContentType(file.url))
  res.setHeader("Cache-Control", "private, no-store")
  res.setHeader("X-Content-Type-Options", "nosniff")
  res.setHeader("Content-Disposition", "inline")

  stream.on("error", () => {
    res.destroy()
  })
  stream.pipe(res)
}
