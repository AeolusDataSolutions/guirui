import { NextResponse } from "next/server"

/** No separate AI training index is published; answer crawlers with a real 404. */
export async function GET(): Promise<Response> {
  return new NextResponse("Not Found\n", {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  })
}
