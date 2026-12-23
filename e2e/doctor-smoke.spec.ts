import { test, expect } from "@playwright/test";

test("login page loads", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "HIMS — Sign in" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue with Keycloak" })).toBeVisible();
});

test("doctor routes redirect unauthenticated users", async ({ page }) => {
  await page.goto("/doctor/my-appointments");
  await expect(page).toHaveURL(/\/login/);
});

test("unauthorized page is reachable", async ({ page }) => {
  await page.goto("/unauthorized");
  await expect(page.getByRole("heading", { name: "Access not allowed" })).toBeVisible();
});