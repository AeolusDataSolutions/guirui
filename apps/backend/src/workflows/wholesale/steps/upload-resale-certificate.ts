import { Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  decodeResaleCertificate,
  type ResaleCertificateInput,
} from "../../../utils/resale-certificate-input"

/**
 * Stores the resale certificate as a private file and returns its id, or null
 * when the applicant sent none. Validates again here so the workflow is safe
 * to call from anywhere. The compensation deletes the file if a later step
 * fails, so a failed application leaves no orphaned upload behind.
 */
export const uploadResaleCertificateStep = createStep(
  "upload-resale-certificate",
  async (
    input: { certificate?: ResaleCertificateInput | null },
    { container },
  ) => {
    if (!input.certificate) {
      return new StepResponse<string | null, string | null>(null, null)
    }
    const decoded = decodeResaleCertificate(input.certificate)
    const files = container.resolve(Modules.FILE)
    const [file] = await files.createFiles([
      {
        filename: decoded.filename,
        mimeType: decoded.mimeType,
        // Canonical base64, which every file provider decodes.
        content: input.certificate.content_base64,
        access: "private" as const,
      },
    ])
    return new StepResponse<string | null, string | null>(file.id, file.id)
  },
  async (fileId, { container }) => {
    if (!fileId) {
      return
    }
    await container.resolve(Modules.FILE).deleteFiles([fileId])
  },
)
