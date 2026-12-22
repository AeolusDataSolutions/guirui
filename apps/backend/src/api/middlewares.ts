import {
  allowFields,
  authenticate,
  configureStoreSearch,
  defineMiddlewares,
  validateAndTransformBody,
  validateAndTransformQuery,
} from '@medusajs/framework/http'
import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from '@medusajs/framework/http'
import { StoreAmbassadorApplication } from './store/ambassador-application/validators'
import { StoreCompleteAmbassadorInvite } from './store/ambassador-invites/[token]/validators'
import { StoreRequestAmbassadorStatus } from './store/ambassador-status/request/validators'
import { StoreCafeInquiry } from './store/cafe-inquiry/validators'
import { StorePartnershipInquiry } from './store/partnership-inquiry/validators'
import { StoreNewsletterSignup } from './store/newsletter/validators'
import {
  StoreSubscriptionSignInRequest,
  StoreSubscriptionSignInVerify,
} from './store/subscription-sign-in/validators'
import { StoreCreateReview } from './store/reviews/validators'
import { StoreListReviewsQuery } from './store/products/[id]/reviews/validators'
import { AdminListReviewsQuery, AdminReviewAction } from './admin/reviews/validators'
import { StoreClaimOrder } from './store/customers/me/claim-order/validators'
import { StoreUpdatePaymentMethodAll } from './store/customers/me/subscriptions/[id]/payment-method-all/validators'
import { StoreRequestOrderTransferByNumber } from './store/orders/transfer-request/validators'
import { StoreOrderHelp } from './store/order-help/validators'
import { StoreOrderLinkReturn } from './store/order-links/[token]/returns/validators'
import { AdminListOrderHelpQuery } from './admin/order-help/validators'
import { adminAmbassadorsMiddlewares } from './admin/ambassadors/middlewares'
import { adminApprovalsMiddlewares } from './admin/approvals/middlewares'
import { adminCompaniesMiddlewares } from './admin/companies/middlewares'
import { adminPartnershipInquiriesMiddlewares } from './admin/partnership-inquiries/middlewares'
import { adminOrdersMiddlewares } from './admin/orders/middlewares'
import { adminChitChatsMiddlewares } from './admin/chit-chats/middlewares'
import { adminStandingOrdersMiddlewares } from './admin/standing-orders/middlewares'
import { adminQuotesMiddlewares } from './admin/quotes/middlewares'
import { storeApprovalsMiddlewares } from './store/approvals/middlewares'
import { storeCartsMiddlewares } from './store/carts/middlewares'
import { subscriptionGuardMiddlewares } from './store/carts/subscription-guards'
import { storeCompaniesMiddlewares } from './store/companies/middlewares'
import { storeSafeCompanyFieldsAt } from './store/companies/query-config'
import { storeQuotesMiddlewares } from './store/quotes/middlewares'
import { storeStandingOrdersMiddlewares } from './store/standing-orders/middlewares'
import { storeWholesaleMiddlewares } from './store/wholesale/middlewares'
import { stripReservedCartMetadata } from '../utils/cart-metadata-guard'
import { guardStaffOnlyReturnFields } from '../utils/return-guard'
import { guardCompletedCartPayment } from './middlewares/guard-completed-cart-payment'
import { guardOrderOwner } from './middlewares/guard-order-owner'
import { scopeOrdersBySalesChannel } from './middlewares/scope-orders-by-sales-channel'
import { ensureOrderCodeOnRead } from './middlewares/ensure-order-code'
import { guardPaginationQuery } from './middlewares/guard-pagination-query'
import { requireOutreachToken } from './middlewares/require-outreach-token'

// The public order code is the only order number shoppers see. Medusa's store
// order routes only return linked fields that are explicitly allowed.
const STORE_ORDER_CODE_FIELDS = ['order_code', 'order_code.id', 'order_code.code']
// Named one by one: a label's `label_url` is the printable label and stays private.
const STORE_ORDER_TRACKING_FIELDS = [
  'fulfillments.labels.tracking_number',
  'fulfillments.labels.tracking_url',
]

const ADMIN_CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https:; style-src 'self' 'unsafe-inline' https:; img-src 'self' data: blob: https:; font-src 'self' data: https:; connect-src 'self' https:; frame-ancestors 'none'; object-src 'none'; base-uri 'self'"

const SECURITY_TXT = [
  'Contact: mailto:hello@guiruimatcha.com',
  'Expires: 2027-11-23T00:00:00.000Z',
  'Preferred-Languages: en',
  'Canonical: https://guiruimatcha.com/.well-known/security.txt',
  '',
].join('\n')

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000
const RATE_LIMIT_MAX_BUCKETS = 10_000
const AUTH_RATE_LIMIT_MAX = 20
const SENSITIVE_AUTH_RATE_LIMIT_MAX = 5
const NEWSLETTER_RATE_LIMIT_MAX = 5
const ORDER_TRANSFER_RATE_LIMIT_MAX = 5

type AuthRateLimitTier = 'auth' | 'sensitive-auth'
type RateLimitTier = AuthRateLimitTier | 'newsletter' | 'order-transfer'

type RateLimitBucket = {
  count: number
  resetAt: number
}

const rateLimitBuckets = new Map<string, RateLimitBucket>()

// The API loader mounts global middleware on "/*", which makes Express strip
// the matched prefix from req.path (leaving it as "/"). originalUrl keeps the
// full request path, so prefix checks below behave as intended.
const getRequestPath = (req: MedusaRequest): string => {
  const url = req.originalUrl || req.url || '/'
  const queryIndex = url.indexOf('?')

  return queryIndex === -1 ? url : url.slice(0, queryIndex)
}

const getAuthRateLimitTier = (pathname: string): AuthRateLimitTier | null => {
  // Express matches routes case-insensitively by default, so normalize before
  // comparing prefixes to avoid bypassing the limiter with e.g. /AUTH/user/login.
  const normalized = pathname.toLowerCase()

  if (normalized === '/auth/user' || normalized.startsWith('/auth/user/')) {
    return 'sensitive-auth'
  }

  if (normalized === '/admin/auth' || normalized.startsWith('/admin/auth/')) {
    return 'sensitive-auth'
  }

  if (normalized === '/auth' || normalized.startsWith('/auth/')) {
    return 'auth'
  }

  // Each application notifies the internal inbox, so the form shares the
  // auth limit (20 per 15 minutes per client) to keep it from being flooded.
  if (
    normalized === '/store/wholesale/applications' ||
    normalized.startsWith('/store/wholesale/applications/')
  ) {
    return 'auth'
  }

  if (normalized === '/store/cafe-inquiry' || normalized === '/store/cafe-inquiry/') return 'auth'

  // Passwordless sign-in issues codes and accepts guesses, so it shares the
  // auth window (20 requests per 15 minutes per client). The per-email send
  // and per-challenge guess limits in Redis are a second, shared layer.
  if (normalized.startsWith('/store/subscription-sign-in/')) return 'auth'

  // Each partnership inquiry is stored for the team to triage in the admin, so
  // the form shares the auth limit (20 per 15 minutes per client) to keep it
  // from being flooded.
  if (
    normalized === '/store/partnership-inquiry' ||
    normalized.startsWith('/store/partnership-inquiry/')
  ) {
    return 'auth'
  }

  // Each ambassador application notifies the team inbox, so the form shares
  // the auth limit (20 per 15 minutes per client) to keep it from being flooded.
  if (
    normalized === '/store/ambassador-application' ||
    normalized.startsWith('/store/ambassador-application/') ||
    normalized === '/store/ambassador-invites' ||
    normalized.startsWith('/store/ambassador-invites/') ||
    normalized === '/store/ambassador-status' ||
    normalized.startsWith('/store/ambassador-status/')
  ) {
    return 'auth'
  }

  // The outreach token routes take a bearer token; the auth window (20 per 15
  // minutes per client) caps guesses. The outreach tool sends one request per
  // batch of up to 500 cafés, so it stays well inside it.
  if (normalized === '/outreach' || normalized.startsWith('/outreach/')) return 'auth'

  // Standing order routes are left out on purpose: they need a signed-in
  // buyer, and the wholesale app calls them from its own server, so a bucket
  // per client IP would be shared by every buyer.

  return null
}

const getRateLimitTier = (req: MedusaRequest): RateLimitTier | null => {
  // The newsletter endpoint is public, so it gets its own per-IP window.
  const path = getRequestPath(req).toLowerCase()
  if (req.method === 'POST' && (path === '/store/newsletter' || path === '/store/newsletter/')) {
    return 'newsletter'
  }

  // Each accepted request emails the order's owner, so the number-and-email
  // guesses are capped per client.
  if (
    req.method === 'POST' &&
    (path === '/store/orders/transfer-request' || path === '/store/orders/transfer-request/')
  ) {
    return 'order-transfer'
  }

  return getAuthRateLimitTier(path)
}

const getRateLimitMax = (tier: RateLimitTier): number => {
  if (tier === 'newsletter') {
    return NEWSLETTER_RATE_LIMIT_MAX
  }

  if (tier === 'order-transfer') {
    return ORDER_TRANSFER_RATE_LIMIT_MAX
  }

  return tier === 'sensitive-auth' ? SENSITIVE_AUTH_RATE_LIMIT_MAX : AUTH_RATE_LIMIT_MAX
}

const getRateLimitMessage = (tier: RateLimitTier): string => {
  if (tier === 'newsletter') {
    return 'Too many newsletter signups. Try again later.'
  }

  if (tier === 'order-transfer') {
    return 'Too many transfer requests. Try again later.'
  }

  return 'Too many authentication attempts. Try again later.'
}

const getClientKey = (req: MedusaRequest): string => {
  const header = req.headers['cf-connecting-ip']
  const headerValue = Array.isArray(header) ? header[0] : header
  const cloudflareIp = headerValue?.split(',')[0]?.trim()

  if (cloudflareIp) {
    return cloudflareIp
  }

  return req.ip || 'unknown'
}

// Keeps the fixed-window bucket map bounded: first drop expired windows, then
// evict the oldest entries if the map is still at the cap.
const pruneRateLimitBuckets = (now: number): void => {
  if (rateLimitBuckets.size < RATE_LIMIT_MAX_BUCKETS) {
    return
  }

  for (const [key, bucket] of rateLimitBuckets.entries()) {
    if (bucket.resetAt <= now) {
      rateLimitBuckets.delete(key)
    }
  }

  if (rateLimitBuckets.size < RATE_LIMIT_MAX_BUCKETS) {
    return
  }

  for (const key of rateLimitBuckets.keys()) {
    if (rateLimitBuckets.size < RATE_LIMIT_MAX_BUCKETS) {
      break
    }

    rateLimitBuckets.delete(key)
  }
}

const securityHeadersMiddleware = (
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) => {
  res.removeHeader('X-Powered-By')
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(self)'
  )

  const pathname = getRequestPath(req).toLowerCase()

  if (pathname.startsWith('/app') || pathname.startsWith('/admin')) {
    res.setHeader('Content-Security-Policy', ADMIN_CSP)
  }

  next()
}

export const rateLimitMiddleware = (
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) => {
  if (req.method === 'OPTIONS') {
    return next()
  }

  const tier = getRateLimitTier(req)

  if (!tier) {
    return next()
  }

  const now = Date.now()
  pruneRateLimitBuckets(now)

  const key = `${tier}:${getClientKey(req)}`
  const stored = rateLimitBuckets.get(key)
  const bucket =
    !stored || stored.resetAt <= now
      ? { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS }
      : stored

  bucket.count += 1
  rateLimitBuckets.set(key, bucket)

  if (bucket.count > getRateLimitMax(tier)) {
    const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))

    res.setHeader('Retry-After', String(retryAfter))
    res.status(429).json({
      type: 'rate_limit',
      message: getRateLimitMessage(tier),
    })

    return
  }

  return next()
}

const securityTxtMiddleware = (
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) => {
  // Express serves HEAD requests through GET handlers, so check explicitly to
  // keep this endpoint GET-only and let other methods fall through.
  if (req.method !== 'GET') {
    return next()
  }

  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.setHeader('Cache-Control', 'public, max-age=3600')
  res.send(SECURITY_TXT)
}

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  routes: [
    {
      matcher: '/*',
      middlewares: [securityHeadersMiddleware, rateLimitMiddleware, guardPaginationQuery],
    },
    {
      // Café offer links for the outreach tool (LEON-557). Only the
      // CAFE_OFFER_API_TOKEN bearer token gets in; it opens nothing else.
      matcher: '/outreach/*',
      middlewares: [requireOutreachToken],
    },
    {
      method: ['GET'],
      matcher: '/.well-known/security.txt',
      middlewares: [securityTxtMiddleware],
    },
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
      matcher: '/store/subscription-sign-in/request',
      middlewares: [validateAndTransformBody(StoreSubscriptionSignInRequest)],
    },
    {
      method: ['POST'],
      matcher: '/store/subscription-sign-in/verify',
      middlewares: [validateAndTransformBody(StoreSubscriptionSignInVerify)],
    },
    {
      method: ['POST'],
      matcher: '/store/cafe-inquiry',
      middlewares: [validateAndTransformBody(StoreCafeInquiry)],
    },
    {
      method: ['POST'],
      matcher: '/store/partnership-inquiry',
      middlewares: [validateAndTransformBody(StorePartnershipInquiry)],
    },
    {
      method: ['POST'],
      matcher: '/store/ambassador-application',
      middlewares: [validateAndTransformBody(StoreAmbassadorApplication)],
    },
    {
      method: ['POST'],
      matcher: '/store/ambassador-invites/:token',
      middlewares: [validateAndTransformBody(StoreCompleteAmbassadorInvite)],
    },
    {
      method: ['POST'],
      matcher: '/store/ambassador-status/request',
      middlewares: [validateAndTransformBody(StoreRequestAmbassadorStatus)],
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
      matcher: '/store/customers/me/claim-order',
      middlewares: [
        authenticate('customer', ['session', 'bearer']),
        validateAndTransformBody(StoreClaimOrder),
      ],
    },
    {
      method: ['POST'],
      matcher: '/store/customers/me/subscriptions/:id/payment-method-setup',
      middlewares: [
        authenticate('customer', ['session', 'bearer']),
      ],
    },
    {
      method: ['POST'],
      matcher: '/store/customers/me/subscriptions/:id/payment-method-all',
      middlewares: [
        authenticate('customer', ['session', 'bearer']),
        validateAndTransformBody(StoreUpdatePaymentMethodAll),
      ],
    },
    {
      method: ['POST'],
      matcher: '/store/orders/transfer-request',
      middlewares: [
        authenticate('customer', ['session', 'bearer']),
        validateAndTransformBody(StoreRequestOrderTransferByNumber),
      ],
    },
    {
      method: ['POST'],
      matcher: '/store/carts',
      middlewares: [stripReservedCartMetadata],
    },
    {
      method: ['POST'],
      matcher: '/store/carts/:id',
      middlewares: [stripReservedCartMetadata],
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
    // B2B modules ported from medusajs/b2b-starter (company, quote, approval).
    ...adminAmbassadorsMiddlewares,
    ...adminCompaniesMiddlewares,
    ...adminOrdersMiddlewares,
    ...adminChitChatsMiddlewares,
    ...adminPartnershipInquiriesMiddlewares,
    ...adminQuotesMiddlewares,
    ...adminStandingOrdersMiddlewares,
    ...adminApprovalsMiddlewares,
    ...storeCartsMiddlewares,
    ...subscriptionGuardMiddlewares,
    ...storeCompaniesMiddlewares,
    ...storeWholesaleMiddlewares,
    ...storeQuotesMiddlewares,
    ...storeApprovalsMiddlewares,
    ...storeStandingOrdersMiddlewares,
    // Medusa treats an order id as the guest's access secret. A signed-in
    // shopper must only reach their own orders; guests keep the confirmation
    // redirect working while guest links use encrypted tokens instead.
    {
      method: ['GET'],
      matcher: '/store/orders',
      middlewares: [scopeOrdersBySalesChannel],
    },
    {
      method: ['GET'],
      matcher: '/store/orders/:id',
      middlewares: [
        authenticate('customer', ['session', 'bearer'], { allowUnauthenticated: true }),
        guardOrderOwner,
        ensureOrderCodeOnRead(),
      ],
    },
    // No `method` on purpose: method-less entries run before Medusa's own query
    // validation, which is where allowed fields are read.
    {
      matcher: '/store/orders',
      middlewares: [allowFields(...STORE_ORDER_CODE_FIELDS)],
    },
    {
      matcher: '/store/orders/:id',
      middlewares: [allowFields(...STORE_ORDER_CODE_FIELDS, ...STORE_ORDER_TRACKING_FIELDS)],
    },
    {
      method: ['GET'],
      matcher: '/store/orders/:id/post-purchase',
      middlewares: [ensureOrderCodeOnRead()],
    },
    {
      method: ['POST'],
      matcher: '/store/payment-collections',
      middlewares: [guardCompletedCartPayment],
    },
    {
      matcher: '/store/customers/me',
      middlewares: [allowFields('employee')],
    },
    {
      matcher: '/store/carts',
      middlewares: [
        allowFields(
          ...storeSafeCompanyFieldsAt('company'),
          'company.approval_settings',
          'approvals',
          'approval_status',
          'sales_channel.id',
          'sales_channel.metadata'
        ),
      ],
    },
  ],
})
