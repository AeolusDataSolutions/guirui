import repeat from "@lib/util/repeat"
import type { SubscriptionOffer } from "@lib/util/subscription-types"
import { HttpTypes } from "@medusajs/types"
import { Table } from "@modules/common/components/ui"

import Item from "@modules/cart/components/item"
import SkeletonLineItem from "@modules/skeletons/components/skeleton-line-item"

type ItemsTemplateProps = {
  cart?: HttpTypes.StoreCart
  subscriptionOffers?: SubscriptionOffer[]
}

const ItemsTemplate = ({
  cart,
  subscriptionOffers = [],
}: ItemsTemplateProps) => {
  const items = cart?.items
  return (
    <div>
      <div className="pb-6 border-b border-mist flex flex-col gap-2">
        <h1 className="display text-storefront-section small:text-storefront-display">Cart</h1>
      </div>
      {items ? (
        <div className="flex flex-col">
          {[...items]
            .sort((a, b) => {
              return (a.created_at ?? "") > (b.created_at ?? "") ? -1 : 1
            })
            .map((item) => {
              const offer = subscriptionOffers.find(
                (o) =>
                  o.product_id === item.product_id &&
                  o.variant_id === item.variant_id
              )
              return (
                <Item
                  key={item.id}
                  item={item}
                  currencyCode={cart?.currency_code}
                  subscriptionFrequencies={offer?.allowed_frequencies}
                />
              )
            })}
        </div>
      ) : (
        <Table>
          <Table.Body>
            {repeat(5).map((i) => {
              return <SkeletonLineItem key={i} />
            })}
          </Table.Body>
        </Table>
      )}
    </div>
  )
}

export default ItemsTemplate
