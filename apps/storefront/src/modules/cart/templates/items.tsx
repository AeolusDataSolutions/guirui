import repeat from "@lib/util/repeat"
import { HttpTypes } from "@medusajs/types"
import { Eyebrow } from "@modules/common/components/label"
import { Table } from "@modules/common/components/ui"

import Item from "@modules/cart/components/item"
import SkeletonLineItem from "@modules/skeletons/components/skeleton-line-item"

type ItemsTemplateProps = {
  cart?: HttpTypes.StoreCart
}

const ItemsTemplate = ({ cart }: ItemsTemplateProps) => {
  const items = cart?.items
  return (
    <div>
      <div className="pb-6 border-b border-mist flex flex-col gap-2">
        <Eyebrow>Shopping Bag</Eyebrow>
        <h1 className="display text-storefront-section small:text-storefront-display">Cart</h1>
      </div>
      <Table>
        <Table.Header className="border-t-0 [&_tr]:border-b [&_tr]:border-mist">
          <Table.Row className="hover:bg-transparent">
            <Table.HeaderCell className="!pl-0 label-eyebrow font-normal h-11">
              Item
            </Table.HeaderCell>
            <Table.HeaderCell className="h-11"></Table.HeaderCell>
            <Table.HeaderCell className="label-eyebrow font-normal h-11">
              Quantity
            </Table.HeaderCell>
            <Table.HeaderCell className="hidden small:table-cell label-eyebrow font-normal h-11">
              Price
            </Table.HeaderCell>
            <Table.HeaderCell className="!pr-0 text-right label-eyebrow font-normal h-11">
              Total
            </Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body className="[&_tr]:border-mist">
          {items
            ? items
                .sort((a, b) => {
                  return (a.created_at ?? "") > (b.created_at ?? "") ? -1 : 1
                })
                .map((item) => {
                  return (
                    <Item
                      key={item.id}
                      item={item}
                      currencyCode={cart?.currency_code}
                    />
                  )
                })
            : repeat(5).map((i) => {
                return <SkeletonLineItem key={i} />
              })}
        </Table.Body>
      </Table>
    </div>
  )
}

export default ItemsTemplate
