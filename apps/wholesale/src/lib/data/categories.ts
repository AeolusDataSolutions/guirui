"use server"

import { sdk } from "@/lib/config"
import { getAuthHeaders } from "@/lib/data/cookies"
import { assignProducts } from "@/lib/util/category-products"
import { pricedFetchOptions } from "./fetch-options"
import { HttpTypes } from "@medusajs/types"

const MAX_PRODUCTS = 1000

export const listCategories = async (
  query?: Record<string, any>
): Promise<HttpTypes.StoreProductCategory[]> => {
  const limit = query?.limit || 100

  const headers = { ...(await getAuthHeaders()) }
  const [products, categories] = await Promise.all([
    fetchProductCategories(headers),
    fetchCategories({ limit, ...query }, headers),
  ])

  return assignProducts(categories, products)
}

const fetchCategories = (
  query: Record<string, any>,
  headers: Record<string, string>
) =>
  sdk.client
    .fetch<{ product_categories: HttpTypes.StoreProductCategory[] }>(
      "/store/product-categories",
      {
        query: {
          fields:
            "*category_children,*parent_category,*parent_category.parent_category",
          ...query,
        },
        headers,
        ...pricedFetchOptions,
      }
    )
    .then(({ product_categories }) => product_categories)

const fetchProductCategories = (headers: Record<string, string>) =>
  sdk.client
    .fetch<HttpTypes.StoreProductListResponse>("/store/products", {
      query: { fields: "id,*categories", limit: MAX_PRODUCTS },
      headers,
      ...pricedFetchOptions,
    })
    .then(({ products }) => products)

export const getCategoryByHandle = async (
  categoryHandle: string[]
): Promise<HttpTypes.StoreProductCategory> => {
  const handle = `${categoryHandle.join("/")}`

  return sdk.client
    .fetch<HttpTypes.StoreProductCategoryListResponse>(
      `/store/product-categories`,
      {
        query: {
          fields: "*category_children",
          handle,
        },
        headers: { ...(await getAuthHeaders()) },
        ...pricedFetchOptions,
      }
    )
    .then(({ product_categories }) => product_categories[0])
}
