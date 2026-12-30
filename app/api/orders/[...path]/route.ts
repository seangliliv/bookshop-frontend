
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
  const url = `${API_BASE_URL}${endpoint}${request.nextUrl.search}`;

  const headers = new Headers({
    accept: "application/json",
  });

  // Forward the customer's authenticated session.
  const cookie = request.headers.get("cookie");
  if (cookie) headers.set("cookie", cookie);

  // The backend checks the trusted frontend origin.
  const origin = request.headers.get("origin");
  if (origin) headers.set("origin", origin);

  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);

  try {
    const upstream = await fetch(url, {
      method: request.method,
      headers,
      body:
        request.method === "POST" || request.method === "PUT"
          ? await request.text()
          : undefined,
      cache: "no-store",
    });

    const responseBody = await upstream.text();
    const responseHeaders = new Headers({
      "content-type":
        upstream.headers.get("content-type") || "application/json",
    });

    const setCookie = upstream.headers.get("set-cookie");
    if (setCookie) responseHeaders.set("set-cookie", setCookie);

    return new NextResponse(responseBody || null, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error("Order API proxy failed:", error);

    return NextResponse.json(
      { detail: "Unable to connect to the order service." },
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
