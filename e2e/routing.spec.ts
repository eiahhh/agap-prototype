import { test, expect, Page } from "@playwright/test";

// Helper to log in demo accounts
async function loginAs(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

// Helper to sign out
async function signOut(page: Page) {
  await page.goto("/dashboard");
  const signOutBtn = page.getByRole("button", { name: "Sign out" });
  if (await signOutBtn.isVisible()) {
    await signOutBtn.click();
    await expect(page).toHaveURL(/\/login$/);
  }
}

test.describe("AGAP Routing - Public & Protected Route Guard (Signed Out)", () => {
  test.beforeEach(async ({ context }) => {
    // Clear cookies to guarantee signed-out state
    await context.clearCookies();
  });

  test("redirects protected routes to /login when signed out", async ({ page }) => {
    // Root route redirects to /login
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);

    // Dashboard routes redirect to /login
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);

    await page.goto("/dashboard/requests");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("allows unauthenticated access to public routes", async ({ page }) => {
    const publicRoutes = ["/login", "/register", "/forgot-password", "/unauthorized"];

    for (const route of publicRoutes) {
      const response = await page.goto(route);
      expect(response?.status(), `Route ${route} should return 200 OK`).toBe(200);
      await expect(page).toHaveURL(new RegExp(`${route}$`));
    }
  });
});

test.describe("AGAP Routing - Reverse Redirection (Signed In)", () => {
  test("redirects authenticated users away from public auth pages to /dashboard", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");

    // Root route redirects to /dashboard
    await page.goto("/");
    await expect(page).toHaveURL(/\/dashboard$/);

    // Auth pages redirect to /dashboard
    await page.goto("/login");
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto("/register");
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto("/forgot-password");
    await expect(page).toHaveURL(/\/dashboard$/);

    await signOut(page);
  });
});

test.describe("AGAP Routing - Access Denied (403 Unauthorized)", () => {
  test("displays 403 page when non-admin accesses restricted route and links back to dashboard", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");

    // Attempt to access Super Admin restricted route
    await page.goto("/dashboard/requests");
    await expect(page).toHaveURL(/\/unauthorized$/);

    // Verify 403 page UI elements
    await expect(page.getByText("403")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();
    await expect(
      page.getByText("Your account doesn't have permission to view this page.")
    ).toBeVisible();

    // Verify 'Back to dashboard' button
    const backBtn = page.getByRole("link", { name: "Back to dashboard" });
    await expect(backBtn).toBeVisible();
    await backBtn.click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await signOut(page);
  });
});

test.describe("AGAP Routing - Page Not Found (404 Error Handling)", () => {
  test("displays 404 page for non-existent route with working link home", async ({ page, context }) => {
    await context.clearCookies();

    // Navigate to non-existent route
    await page.goto("/non-existent-page-route-1234");

    // Verify 404 page UI elements
    await expect(page.getByText("404")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await expect(
      page.getByText("The page you're looking for doesn't exist or has been moved.")
    ).toBeVisible();

    // Verify 'Go to home' button
    const homeBtn = page.getByRole("link", { name: "Go to home" });
    await expect(homeBtn).toBeVisible();
    await homeBtn.click();

    // For signed-out user, clicking home routes to /login
    await expect(page).toHaveURL(/\/login$/);
  });
});
