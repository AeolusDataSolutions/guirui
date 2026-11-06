import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { PRODUCT_REVIEW_MODULE } from "../../../../../../modules/product-review"
import type ProductReviewModuleService from "../../../../../../modules/product-review/service"
import { hasPhotoFile, photoContentType } from "../../../photo-access"

/**
 * Streams one customer photo to staff. Admin routes require an authenticated
 * user by default. The file must be listed on the help request in the path,
 * otherwise the response is 404 so ids cannot be probed across requests.
 */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const { id, fileId } = req.params as { id: string; fileId: string }
  const service: ProductReviewModuleService = req.scope.resolve(PRODUCT_REVIEW_MODULE)
  const files = req.scope.resolve(Modules.FILE)

  const helpRequest = await service.retrieveOrderHelpRequest(id)
  if (!hasPhotoFile(helpRequest.photo_file_ids, fileId)) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Photo not found")
  }

  const file = await files.retrieveFile(fileId)
  const stream = await files.getDownloadStream(fileId)

  res.setHeader("Content-Type", photoContentType(file.url))
  res.setHeader("Cache-Control", "private, no-store")
  res.setHeader("X-Content-Type-Options", "nosniff")
  res.setHeader("Content-Disposition", "inline")

  stream.on("error", () => {
    res.destroy()
  })
  stream.pipe(res)
}
