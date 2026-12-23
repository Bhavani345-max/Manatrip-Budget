import { test, expect } from "@playwright/test";

test.use({
  channel: "chrome",
  baseURL: process.env.TEST_BASE_URL || "http://127.0.0.1:3001",
});
const api = "/api";
const data = {
  name: "Validation",
  start_date: "2027-01-12",
  end_date: "2027-01-14",
  budget_paise: 10000,
};
test("health, invalid input and missing trips", async ({ request }) => {
  expect((await request.get(api + "/health")).status()).toBe(200);
  expect((await request.get(api + "/docs")).status()).toBe(404);
  expect((await request.get(api + "/openapi.json")).status()).toBe(404);
  for (const change of [
    { budget_paise: 0 },
    { budget_paise: -1 },
    { budget_paise: 0.1 },
    { name: " " },
    { end_date: "2027-01-10" },
    { start_date: "2027-02-30" },
  ]) {
    expect(
      (
        await request.post(api + "/trips", { data: { ...data, ...change } })
      ).status(),
    ).toBe(422);
  }
  const missing = api + "/trips/2147483647";
  expect((await request.get(missing)).status()).toBe(404);
  const expense = { name: "Cab", category: "Transport", amount_paise: 100 };
  expect(
    (await request.post(missing + "/expenses", { data: expense })).status(),
  ).toBe(404);
  for (const change of [
    { amount_paise: 0 },
    { amount_paise: -1 },
    { name: " " },
    { category: "Taxi" },
  ]) {
    expect(
      (
        await request.post(missing + "/expenses", {
          data: { ...expense, ...change },
        })
      ).status(),
    ).toBe(422);
  }
});

test("Vizag Getaway survives refresh", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Trip name").fill("Vizag Getaway");
  await page.getByLabel("Start date").fill(data.start_date);
  await page.getByLabel("End date").fill(data.end_date);
  await page.getByLabel("Total budget").fill("6000");
  await page.getByRole("button", { name: "Create trip" }).click();
  await expect(page).toHaveURL(/\/trips\/\d+$/);
  const tripPath = new URL(page.url()).pathname;
  await expect(page.getByText("No expenses yet.")).toBeVisible();
  await page.getByLabel("Expense name").fill("Train tickets");
  await page.getByLabel("Category").selectOption("Transport");
  await page.getByLabel("Amount").fill("300");
  await page.getByRole("button", { name: "Add expense" }).click();
  await expect(page.getByRole("status")).toContainText("expense saved");
  await expect(page.getByText("Spending by category")).toBeVisible();
  for (const reload of [false, true]) {
    if (reload) await page.reload();
    await expect(page.locator("dd")).toHaveText(["₹6,000", "₹300", "₹5,700"]);
    await expect(page.locator("li")).toContainText(
      "Train ticketsTransport₹300",
    );
    await expect(
      page.getByRole("heading", { name: "Vizag Getaway" }),
    ).toBeVisible();
  }
  await page.getByRole("navigation").getByText("My trips").click();
  const saved = page.locator(`a[href="${tripPath}"]`);
  await expect(saved).toContainText("₹5,700");
  await page.getByRole("button", { name: /Toggle light/ }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await saved.click();
  await expect(page.locator("dd")).toHaveText(["₹6,000", "₹300", "₹5,700"]);
});

test("mobile over budget", async ({ page }) => {
  const request = page.request;
  const trip = await (
    await request.post(api + "/trips", {
      data: { ...data, name: "Over budget test" },
    })
  ).json();
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/trips/" + trip.id);
  await page.getByLabel("Expense name").fill("Lunch");
  await page.getByLabel("Category").selectOption("Food");
  await page.getByLabel("Amount").fill("125.50");
  await page.getByRole("button", { name: "Add expense" }).click();
  await expect(page.getByText("Over budget", { exact: true })).toBeVisible();
  await expect(page.locator("dd")).toHaveText(["₹100", "₹125.50", "₹25.50"]);
  expect(
    await page.locator("body").evaluate((el) => el.scrollWidth),
  ).toBeLessThanOrEqual(360);
});
