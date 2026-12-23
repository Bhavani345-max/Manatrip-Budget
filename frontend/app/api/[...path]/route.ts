import { NextRequest, NextResponse } from "next/server";

// Only forward the endpoints used by the app. Keep FastAPI's docs internal.
async function forward(request: NextRequest) {
  const path = request.nextUrl.pathname.slice("/api/".length);
  const allowed =
    request.method === "GET"
      ? /^(health|trips\/\d+)$/
      : /^trips(\/\d+\/(expenses|members(\/\d+\/entries)?|copy|unlock|key))?$/;
  const localList =
    request.method === "GET" &&
    path === "trips" &&
    process.env.NODE_ENV === "development" &&
    !process.env.VERCEL &&
    !process.env.BACKEND_URL;
  if (!localList && !allowed.test(path)) {
    return Response.json({ detail: "Unknown API route." }, { status: 404 });
  }

  if (
    request.method === "POST" &&
    (request.headers.get("sec-fetch-site") === "cross-site" ||
      request.headers.get("content-type")?.split(";")[0] !== "application/json")
  ) {
    return Response.json(
      { detail: "Expected a same-site JSON request." },
      { status: 403 },
    );
  }
  const id = path.split("/")[1];
  const action = path.split("/")[2];
  let key = request.cookies.get("mana-key-" + id)?.value || "";
  if (action === "unlock") {
    const input = await request.json().catch(() => null);
    key = String(input?.key || "").trim();
    if (!/^[A-Za-z0-9_-]{43}=$/.test(key))
      return Response.json({ detail: "Invalid trip key." }, { status: 403 });
  }
  if (action === "key") {
    return NextResponse.json(
      { key },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  const target = action === "unlock" ? "trips/" + id : path;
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
      new URL(target, base.endsWith("/") ? base : base + "/"),
      {
        method: action === "unlock" ? "GET" : request.method,
        headers: { "Content-Type": "application/json", "X-Trip-Key": key },
        body:
          request.method === "POST" && action !== "unlock"
            ? await request.text()
            : undefined,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      },
    );
    const result = await upstream
      .json()
      .catch(() => ({ detail: "Trip service unavailable." }));
    const response = new NextResponse(JSON.stringify(result), {
      status: upstream.status,
      headers: {
        "Content-Type":
          upstream.headers.get("content-type") || "application/json",
        "Cache-Control": "no-store",
      },
    });
    const token =
      upstream.headers.get("X-Trip-Key") || (action === "unlock" ? key : "");
    if (upstream.ok && result.private && token) {
      response.cookies.set("mana-key-" + result.id, token, {
        httpOnly: true,
        sameSite: "strict",
        secure: request.nextUrl.protocol === "https:" || !!process.env.VERCEL,
        maxAge: 31536000,
        path: "/api/trips/" + result.id,
      });
    }
    return response;
  } catch {
    return Response.json(
      { detail: "Cannot reach the trip service." },
      { status: 502 },
    );
  }
}

export { forward as GET, forward as POST };
