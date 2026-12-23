import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function signedIn() {
  const session = (await cookies()).get("mana-session")?.value;
  if (!session) return false;
  const base =
    process.env.BACKEND_URL ||
    (!process.env.VERCEL ? "http://127.0.0.1:8001/" : undefined);
  if (!base) return false;
  const response = await fetch(
    new URL("auth/session", base.endsWith("/") ? base : base + "/"),
    {
      headers: { "X-Mana-Session": session },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    },
  );
  return response.ok;
}
export async function requireSession(path: string) {
  if (!(await signedIn()))
    redirect(
      path === "/" ? "/login" : "/login?next=" + encodeURIComponent(path),
    );
}
