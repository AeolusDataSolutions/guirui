"use server"

import { sdk } from "@/lib/config"
import { keepListedProducts } from "@/lib/util/category-products"
import { pricedFetchOptions } from "./fetch-options"
import { HttpTypes } from "@medusajs/types"

const MAX_LISTED_PRODUCTS = 1000

export const listCategories = async (
  query?: Record<string, any>
): Promise<HttpTypes.StoreProductCategory[]> => {
  const limit = query?.limit || 100

  const [listedProductIds, categories] = await Promise.all([
    listProductIds(),
    fetchCategories({ limit, ...query }),
  ])

  return keepListedProducts(categories, listedProductIds)
}

const fetchCategories = (query: Record<string, any>) =>
  sdk.client
    .fetch<{ product_categories: HttpTypes.StoreProductCategory[] }>(
      "/store/product-categories",
      {
        query: {
          fields:
            "*category_children,*products,*parent_category,*parent_category.parent_category",
          ...query,
        },
        ...pricedFetchOptions,
      }
    )
    .then(({ product_categories }) => product_categories)

const listProductIds = () =>
  sdk.client
    .fetch<HttpTypes.StoreProductListResponse>("/store/products", {
      query: { fields: "id", limit: MAX_LISTED_PRODUCTS },
      ...pricedFetchOptions,
    })
    .then(({ products }) => products.map(({ id }) => id))

export const getCategoryByHandle = async (
  categoryHandle: string[]
): Promise<HttpTypes.StoreProductCategory> => {
  const handle = `${categoryHandle.join("/")}`

  return sdk.client
    .fetch<HttpTypes.StoreProductCategoryListResponse>(
      `/store/product-categories`,
      {
        query: {
          fields: "*category_children, *products",
          handle,
        },
        ...pricedFetchOptions,
      }
    )
    .then(({ product_categories }) => product_categories[0])
}
