import { adminHeaders } from "./admin"

type Answer = { status: number; data: any }
type Config = { headers: Record<string, string> }

/** Calls the admin standing order API, as the admin unless told otherwise, and returns the answer whatever its status. */
export function adminStandingOrders(api: any) {
  const call = (method: "get" | "post", path: string, body: Record<string, unknown> = {}, headers: Config = adminHeaders) => {
    const url = `/admin/standing-orders${path}`
    const request = method === "get" ? api.get(url, headers) : api.post(url, body, headers)
    return request.catch((error: { response: Answer }) => error.response) as Promise<Answer>
  }
  return {
    get: (path: string, headers?: Config) => call("get", path, {}, headers),
    post: (path: string, body?: Record<string, unknown>, headers?: Config) => call("post", path, body, headers),
  }
}
