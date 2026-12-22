import { retrieveAlignedCart } from "@lib/data/aligned-cart"
import { retrieveCart } from "@lib/data/cart"
import { listCartShippingMethods } from "@lib/data/fulfillment"
import CartDropdown from "../cart-dropdown"

export default async function CartButton({
  countryCode,
}: {
  countryCode?: string
}) {
  const cart = await (countryCode
    ? retrieveAlignedCart(countryCode).then((aligned) => aligned.cart)
    : retrieveCart()
  ).catch(() => null)
  const shippingOptions = cart
    ? ((await listCartShippingMethods(cart.id).catch(() => null)) ?? [])
    : []

  return <CartDropdown cart={cart} shippingOptions={shippingOptions} />
}
