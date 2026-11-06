import {
  authenticate,
  configureStoreSearch,
  defineMiddlewares,
  validateAndTransformBody,
  validateAndTransformQuery,
} from '@medusajs/framework/http'
import { StoreCafeInquiry } from './store/cafe-inquiry/validators'
import { StoreNewsletterSignup } from './store/newsletter/validators'
import { StoreCreateReview } from './store/reviews/validators'
import { StoreListReviewsQuery } from './store/products/[id]/reviews/validators'
import { AdminListReviewsQuery, AdminReviewAction } from './admin/reviews/validators'
import { StoreOrderHelp } from './store/order-help/validators'
import { StoreOrderLinkReturn } from './store/order-links/[token]/returns/validators'
import { AdminListOrderHelpQuery } from './admin/order-help/validators'
import { guardStaffOnlyReturnFields } from '../utils/return-guard'

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  routes: [
    {
      method: ['POST'],
      matcher: '/store/search',
      middlewares: [
        configureStoreSearch({
          allowed_indexes: {
            product: true,
          },
        }),
      ],
    },
    {
      method: ['POST'],
      matcher: '/store/newsletter',
      middlewares: [validateAndTransformBody(StoreNewsletterSignup)],
    },
    {
      method: ['POST'],
      matcher: '/store/cafe-inquiry',
      middlewares: [validateAndTransformBody(StoreCafeInquiry)],
    },
    {
      method: ['GET'],
      matcher: '/store/products/:id/reviews',
      middlewares: [validateAndTransformQuery(StoreListReviewsQuery, {})],
    },
    {
      method: ['POST'],
      matcher: '/store/reviews',
      middlewares: [
        authenticate('customer', ['session', 'bearer'], { allowUnauthenticated: true }),
        validateAndTransformBody(StoreCreateReview),
      ],
    },
    {
      method: ['POST'],
      matcher: '/store/order-help',
      bodyParser: { sizeLimit: '18mb' },
      middlewares: [
        authenticate('customer', ['session', 'bearer'], { allowUnauthenticated: true }),
        validateAndTransformBody(StoreOrderHelp),
      ],
    },
    {
      method: ['POST'],
      matcher: '/store/returns',
      middlewares: [guardStaffOnlyReturnFields],
    },
    {
      method: ['POST'],
      matcher: '/store/order-links/:token/returns',
      middlewares: [validateAndTransformBody(StoreOrderLinkReturn)],
    },
    {
      method: ['GET'],
      matcher: '/admin/order-help',
      middlewares: [validateAndTransformQuery(AdminListOrderHelpQuery, {})],
    },
    {
      method: ['GET'],
      matcher: '/admin/reviews',
      middlewares: [validateAndTransformQuery(AdminListReviewsQuery, {})],
    },
    {
      method: ['POST'],
      matcher: '/admin/reviews/:id',
      middlewares: [validateAndTransformBody(AdminReviewAction)],
    },
  ],
})
