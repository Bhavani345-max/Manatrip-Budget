import { NextRequest } from "next/server";

// Only forward the endpoints used by the app. Keep FastAPI's docs internal.
async function forward(request: NextRequest) {
  const path = request.nextUrl.pathname.slice("/api/".length);
  const allowed =
    request.method === "GET"
      ? /^(health|trips\/\d+)$/
      : /^trips(\/\d+\/expenses)?$/;
  const localList =
    request.method === "GET" &&
    path === "trips" &&
    process.env.NODE_ENV === "development" &&
    !process.env.VERCEL &&
    !process.env.BACKEND_URL;
  if (!localList && !allowed.test(path)) {
    return Response.json({ detail: "Unknown API route." }, { status: 404 });
  }

  // The binding exists only at runtime. Standalone local Next.js uses Uvicorn.
  const base =
    process.env.BACKEND_URL ||
    (!process.env.VERCEL ? "http://127.0.0.1:8001/" : undefined);
  if (!base) {
    return Response.json(
      { detail: "Missing backend service binding." },
      { status: 503 },
    );
  }

  try {
    const upstream = await fetch(
      new URL(path, base.endsWith("/") ? base : base + "/"),
      {
        method: request.method,
        headers: { "Content-Type": "application/json" },
        body: request.method === "POST" ? await request.text() : undefined,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      },
    );
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        "Content-Type":
          upstream.headers.get("content-type") || "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return Response.json(
      { detail: "Cannot reach the trip service." },
      { status: 502 },
    );
  }
}

export { forward as GET, forward as POST };
