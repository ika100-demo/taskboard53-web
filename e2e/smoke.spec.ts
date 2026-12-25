import { expect, test } from "@playwright/test";

import { gotoHydrated } from "./hydration";

test.skip(!process.env.SMOKE_BASE_URL, "SMOKE_BASE_URL not set");

// Read-only, so it runs in every environment. A smoke test that creates or changes data also carries
// @writes in its title (or { tag: "@writes" }) and then runs only in dev (#474). Open pages with gotoHydrated
// before filling or clicking: an input before hydration does a native submit and creates nothing.

test("the root page loads at the base URL @smoke", async ({ page }) => {
  await gotoHydrated(page, "/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("the task list is shown without a load error @smoke", async ({ page }) => {
  await gotoHydrated(page, "/");
  await expect(page.getByRole("heading", { level: 2, name: "All tasks" })).toBeVisible();
  await expect(page.getByText("Tasks could not be loaded. Please try again later.")).toHaveCount(0);
});

test("a task added through the form is the last list item @smoke @writes", async ({ page }) => {
  const title = `smoke-${crypto.randomUUID()}`;
  await gotoHydrated(page, "/");
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Add task" }).click();
  await expect(page.getByRole("list", { name: "All tasks" }).getByRole("listitem").last()).toContainText(title);
});
