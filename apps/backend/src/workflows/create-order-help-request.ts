import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { Modules } from "@medusajs/framework/utils"
import { emitEventStep } from "@medusajs/medusa/core-flows"
import { PRODUCT_REVIEW_MODULE } from "../modules/product-review"
import type ProductReviewModuleService from "../modules/product-review/service"
import type { OrderHelpPhotoMimeType } from "../utils/order-help-input"

export type CreateOrderHelpRequestInput = {
  order_id: string
  customer_id: string | null
  email: string
  reason: "damaged" | "wrong_item" | "lost" | "other"
  item_ids: string[]
  note: string
  /** Already validated and decoded at the route. Content is canonical base64. */
  photos: { filename: string; mime_type: OrderHelpPhotoMimeType; content_base64: string }[]
}

type UploadedPhotos = { file_ids: string[] }
type CreatedHelpRequest = { id: string; photo_count: number }

/**
 * Stores the photos as private files. The compensation deletes them again if a
 * later step fails, so a failed request leaves no orphaned uploads behind.
 */
export const uploadOrderHelpPhotosStep = createStep(
  "upload-order-help-photos",
  async (
    input: { photos: CreateOrderHelpRequestInput["photos"] },
    { container }
  ): Promise<StepResponse<UploadedPhotos, string[]>> => {
    if (input.photos.length === 0) {
      return new StepResponse({ file_ids: [] }, [])
    }
    const files = container.resolve(Modules.FILE)
    const created = await files.createFiles(
      input.photos.map((photo) => ({
        filename: photo.filename,
        mimeType: photo.mime_type,
        content: photo.content_base64,
        access: "private" as const,
      }))
    )
    const fileIds = created.map((file) => file.id)
    return new StepResponse({ file_ids: fileIds }, fileIds)
  },
  async (fileIds: string[] | undefined, { container }) => {
    if (!fileIds?.length) {
      return
    }
    const files = container.resolve(Modules.FILE)
    await files.deleteFiles(fileIds)
  }
)

export const createOrderHelpRequestStep = createStep(
  "create-order-help-request",
  async (
    input: {
      order_id: string
      customer_id: string | null
      email: string
      reason: CreateOrderHelpRequestInput["reason"]
      item_ids: string[]
      note: string
      photo_file_ids: string[]
    },
    { container }
  ): Promise<StepResponse<CreatedHelpRequest, string>> => {
    const service: ProductReviewModuleService = container.resolve(PRODUCT_REVIEW_MODULE)
    // json columns are typed as records by the model; arrays are valid json.
    const record = await service.createOrderHelpRequests({
      ...input,
      item_ids: input.item_ids as unknown as Record<string, unknown>,
      photo_file_ids: input.photo_file_ids as unknown as Record<string, unknown>,
    })
    return new StepResponse(
      { id: record.id, photo_count: input.photo_file_ids.length },
      record.id
    )
  },
  async (recordId: string | undefined, { container }) => {
    if (!recordId) {
      return
    }
    const service: ProductReviewModuleService = container.resolve(PRODUCT_REVIEW_MODULE)
    await service.deleteOrderHelpRequests(recordId)
  }
)

export const createOrderHelpRequestWorkflow = createWorkflow(
  "create-order-help-request",
  function (input: CreateOrderHelpRequestInput) {
    const uploaded = uploadOrderHelpPhotosStep({ photos: input.photos })

    const recordInput = transform({ input, uploaded }, (data) => ({
      order_id: data.input.order_id,
      customer_id: data.input.customer_id,
      email: data.input.email,
      reason: data.input.reason,
      item_ids: data.input.item_ids,
      note: data.input.note,
      photo_file_ids: data.uploaded.file_ids,
    }))

    const record = createOrderHelpRequestStep(recordInput)

    const eventData = transform({ record }, (data) => ({ id: data.record.id }))
    emitEventStep({ eventName: "order_help_request.created", data: eventData })

    return new WorkflowResponse(record)
  }
)

export default createOrderHelpRequestWorkflow
