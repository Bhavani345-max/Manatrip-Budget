import { test, expect, devices, webkit, chromium } from "@playwright/test";
import { signIn } from "./session";

const baseURL = process.env.TEST_BASE_URL || "http://127.0.0.1:3001";
for (const mobile of ["Pixel 7", "iPhone 13"]) {
  test("Private group on " + mobile, async () => {
    test.setTimeout(120000);
    const browser = await (mobile === "Pixel 7"
      ? chromium.launch({ channel: "chrome" })
      : webkit.launch());
    try {
      const context = await browser.newContext({ ...devices[mobile], baseURL });
      const page = await context.newPage();
      await signIn(page.request);
      page.setDefaultTimeout(18000);
      await page.goto("/");
      await page.getByLabel("Trip name").fill("Coastal crew");
      await page.getByLabel("Start date").fill("2027-02-01");
      await page.getByLabel("End date").fill("2027-02-04");
      await page.getByLabel("Total budget").fill("8000");
      await page.getByRole("button", { name: "Create trip" }).click();
      await page.waitForURL(/trips\/\d+$/);
      const path = new URL(page.url()).pathname;
      const api = "/api" + path;
      const dialog = page.getByRole("dialog");
      const names = ["Maya", "Dev", "Riya", "Sam"];
      for (const name of names) {
        await page.getByRole("button", { name: "Add member" }).click();
        await dialog.getByLabel("Member name").fill(name);
        if (name === "Maya") {
          await dialog.getByLabel("Money given").fill("1000");
          await dialog.getByLabel("Contribution note").fill("Advance");
          await dialog.getByLabel("Age").fill("26");
          await dialog.getByLabel("Place").fill("Vizag");
          await dialog.getByLabel("Email").fill("demo@example.com");
          await dialog.getByLabel("Phone").fill("0000000000");
          await dialog.getByLabel(/Aadhaar/).fill("0123");
        }
        await dialog.getByRole("button", { name: "Save member" }).click();
        await dialog.waitFor({ state: "hidden" });
      }
      const fit = async () =>
        expect(
          await page
            .locator("body")
            .evaluate((el) => el.scrollWidth <= innerWidth),
        ).toBe(true);
      await fit();
      await expect(page.locator("dd")).toHaveText(["₹8,000", "₹0", "₹8,000"]);
      for (const [i, item] of [
        "Rail tickets",
        "Lunch",
        "Taxi",
        "Hotel",
        "Tea",
      ].entries()) {
        await page.getByLabel("Expense name").fill(item);
        await page.getByLabel("Paid by").selectOption({ label: names[i % 4] });
        await page.getByLabel("Expense date").fill("2027-02-0" + ((i % 4) + 1));
        await page
          .getByLabel("Category")
          .selectOption(["Transport", "Food", "Transport", "Stay", "Food"][i]);
        await page
          .getByLabel("Amount")
          .fill(["300", "500", "200", "2000", "45.50"][i]);
        await page.getByRole("button", { name: "Add expense" }).click();
        await page.locator("li").filter({ hasText: item }).waitFor();
      }
      await page.reload();
      await page.locator(".person").first().waitFor();
      await fit();
      await expect(page.locator("dd")).toHaveText([
        "₹8,000",
        "₹3,045.50",
        "₹4,954.50",
      ]);
      await expect(page.locator(".person").first()).toContainText("₹345.50");
      await page.locator(".person").first().click();
      await expect(dialog).toContainText("XXXX XXXX 0123");
      await expect(dialog).toContainText("Rail tickets");
      await expect(dialog).toContainText("Tea");
      await expect(dialog).not.toContainText("Hotel");
      await expect(dialog).toContainText("Advance");
      await dialog.getByLabel("Money given").fill("250.25");
      await dialog.getByLabel("Money spent").fill("54.50");
      await dialog.getByLabel("Spent on").fill("Snacks");
      await dialog.getByLabel("Expense category").selectOption("Food");
      await dialog.getByLabel("Entry date").fill("2027-02-04");
      await dialog.getByRole("button", { name: "Save entry" }).click();
      await expect(dialog.locator(".money-summary")).toContainText("₹1,250.25");
      await expect(dialog.locator(".money-summary")).toContainText("₹400");
      await dialog.getByLabel("Close").click();
      await page.reload();
      await expect(page.locator("dd")).toHaveText([
        "₹8,000",
        "₹3,100",
        "₹4,900",
      ]);
      await page.locator(".person").first().click();
      await expect(dialog).toContainText("Snacks");
      await expect(dialog.locator(".money-summary")).toContainText("₹1,250.25");
      expect(
        await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
      await dialog.getByLabel("Close").click();
      const other = await browser.newPage({ ...devices[mobile], baseURL });
      await signIn(other.request);
      expect((await other.request.get(api)).status()).toBe(403);
      expect(
        (
          await other.request.post(api + "/members", {
            data: { name: "Stranger" },
          })
        ).status(),
      ).toBe(403);
      expect(
        (
          await other.request.post(api + "/expenses", {
            data: { name: "Tea", amount_paise: 100, category: "Food" },
          })
        ).status(),
      ).toBe(403);
      const info = await (await page.request.get(api)).json();
      expect(info.members_spent_paise).toBe(310000);
      expect(info.members_given_paise).toBe(125025);
      const entries = api + "/members/" + info.members[0].id + "/entries";
      const entry = { entry_date: "2027-02-01", given_paise: 100 };
      expect(
        (await other.request.post(entries, { data: entry })).status(),
      ).toBe(403);
      for (const change of [
        { given_paise: -1 },
        { spent_paise: 50 },
        { spent_paise: 50, item: "Taxi", entry_date: "2026-12-05" },
      ]) {
        expect(
          (
            await page.request.post(entries, { data: { ...entry, ...change } })
          ).status(),
        ).toBe(422);
      }
      expect(
        (await (await page.request.get(api)).json()).members_given_paise,
      ).toBe(125025);
      expect(info.expenses[2].spent_on).toBe("2027-02-03");
      expect(
        (
          await page.request.post(api + "/members", {
            data: { name: "Test", aadhaar_last4: "000000000000" },
          })
        ).status(),
      ).toBe(422);
      for (const data of [
        { member_id: 2147483647 },
        { spent_on: "2027-01-01" },
      ]) {
        expect(
          (
            await page.request.post(api + "/expenses", {
              data: {
                name: "Tea",
                amount_paise: 100,
                category: "Food",
                ...data,
              },
            })
          ).status(),
        ).toBe(422);
      }
      await page.getByRole("button", { name: "Trip key" }).click();
      const key = await dialog.locator("code").innerText();
      await other.goto(path);
      await other.getByLabel("Trip key").fill(key);
      await other.getByRole("button", { name: "Unlock trip" }).click();
      await other.locator(".person").first().waitFor();
      expect(await other.locator(".person").count()).toBe(4);
      console.log(mobile, path);
    } finally {
      await browser.close();
    }
  });
}
