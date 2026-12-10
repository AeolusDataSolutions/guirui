import { NextResponse } from "next/server"

/** Only /llms.txt is published; keep the fuller variant a real 404. */
export async function GET(): Promise<Response> {
  return new NextResponse("Not Found\n", {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  })
}
