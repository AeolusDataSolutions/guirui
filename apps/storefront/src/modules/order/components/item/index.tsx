import { HttpTypes } from "@medusajs/types"
import { Table, Text } from "@modules/common/components/ui"

import LineItemOptions from "@modules/common/components/line-item-options"
import LineItemPrice from "@modules/common/components/line-item-price"
import Thumbnail from "@modules/products/components/thumbnail"

type ItemProps = {
  item: HttpTypes.StoreCartLineItem | HttpTypes.StoreOrderLineItem
  currencyCode: string
}

const Item = ({ item, currencyCode }: ItemProps) => {
  return (
    <Table.Row
      className="w-full border-b border-mist hover:bg-paper-deep/35 transition-colors"
      data-testid="product-row"
    >
      <Table.Cell className="!pl-0 py-4 pr-4 w-20 small:w-24">
        <div className="relative flex w-16">
          <Thumbnail thumbnail={item.thumbnail} size="square" />
          {item.quantity > 1 && (
            <span
              role="img"
              aria-label={`Quantity ${item.quantity}`}
              className="absolute -bottom-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-xs text-paper tabular-nums"
            >
              <span aria-hidden="true" data-testid="product-quantity">
                {item.quantity}
              </span>
            </span>
          )}
        </div>
      </Table.Cell>

      <Table.Cell className="text-left py-4">
        <Text
          className="font-serif text-base text-ink leading-snug"
          data-testid="product-name"
        >
          {item.product_title}
        </Text>
        <LineItemOptions variant={item.variant} data-testid="product-variant" />
      </Table.Cell>

      <Table.Cell className="!pr-0 py-4 text-sm tabular-nums">
        <span className="!pr-0 flex flex-col items-end h-full justify-center">
          <LineItemPrice
            item={item}
            style="tight"
            currencyCode={currencyCode}
          />
        </span>
      </Table.Cell>
    </Table.Row>
  )
}

export default Item
