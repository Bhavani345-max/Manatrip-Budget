import { expect, type APIRequestContext } from "@playwright/test";
export function credentials() {
  const email = process.env.TEST_EMAIL;
  const password = process.env.TEST_PASSWORD;
  if (!email || !password)
    throw new Error(
      "Set TEST_EMAIL and TEST_PASSWORD before running the browser tests.",
    );
  return { email, password };
}
export async function signIn(request: APIRequestContext) {
  const response = await request.post("/api/auth/login", {
    data: credentials(),
  });
  expect(response.status()).toBe(200);
}
