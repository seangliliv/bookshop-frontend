
import { NextRequest, NextResponse } from "next/server";

const API_BASE_URL = (
  process.env.AUTH_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://bookshop-bakong-khqr-backend.vercel.app"
).replace(/\/+$/, "");

async function proxy(
  request: NextRequest,
  context: { params: Promise<{ path?: string[] }> },
) {
  const { path = [] } = await context.params;

  const endpoint = `/api/orders${path.length ? `/${path.join("/")}` : ""}`;

  const headers = new Headers({
    accept: "application/json",
  });

  const cookie = request.headers.get("cookie");
  const origin = request.headers.get("origin");

  if (cookie) headers.set("cookie", cookie);
  if (origin) headers.set("origin", origin);

  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);

  try {
    const response = await fetch(
      `${API_BASE_URL}${endpoint}${request.nextUrl.search}`,
      {
        method: request.method,
        headers,
        body:
          request.method === "POST"
            ? await request.text()
            : undefined,
        cache: "no-store",
      },
    );

    return new NextResponse(await response.text(), {
      status: response.status,
      headers: {
        "Content-Type":
          response.headers.get("content-type") ||
          "application/json",
      },
    });
  } catch (error) {
    console.error("Order API proxy error:", error);

    return NextResponse.json(
      { detail: "Unable to connect to order service." },
      { status: 502 },
    );
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path?: string[] }> },
) {
  return proxy(request, context);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path?: string[] }> },
) {
  return proxy(request, context);
}
