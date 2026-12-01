import { VariantPrice } from "types/global"

export default function PreviewPrice({
  price,
  from,
}: {
  price: VariantPrice
  from: boolean
}) {
  return (
    <span data-testid="product-price">
      {from && "From "}
      <span data-testid="price">{price.calculated_price}</span>
    </span>
  )
}
