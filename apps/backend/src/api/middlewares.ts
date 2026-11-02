import {
  configureStoreSearch,
  defineMiddlewares,
  validateAndTransformBody,
} from '@medusajs/framework/http'
import { StoreCafeInquiry } from './store/cafe-inquiry/validators'
import { StoreNewsletterSignup } from './store/newsletter/validators'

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
  ],
})
