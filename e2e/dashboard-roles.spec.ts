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
  const signOutBtn = page.getByRole("button", { name: "Sign out" });
  await expect(signOutBtn).toBeVisible();
  await signOutBtn.click();
  await expect(page).toHaveURL(/\/login$/);
}

test.describe("AGAP Role-Based Dashboard - CDRRMO Personnel", () => {
  test("renders personnel header, greeting, and coming soon placeholder", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");

    // Header nav assertions
    const header = page.locator("header");
    await expect(header).toBeVisible();
    await expect(header.getByLabel("AGAP dashboard home")).toBeVisible();
    await expect(header.getByRole("link", { name: "Dashboard", exact: true })).toBeVisible();
    await expect(header.getByRole("link", { name: "Weather" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Announcements" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Reviews" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Records" })).toBeVisible();
    await expect(header.getByRole("link", { name: /Notifications/ })).toBeVisible();
    await expect(header.getByRole("link", { name: "Account requests" })).toBeHidden();
    await expect(header.getByRole("link", { name: "Users" })).toBeHidden();
    await expect(header.getByRole("link", { name: "Roles" })).toBeHidden();
    await expect(header.getByRole("link", { name: "Monitoring", exact: true })).toBeHidden();
    await expect(header.getByRole("link", { name: "Activity", exact: true })).toBeHidden();
    await expect(header.getByText("CDRRMO Officer")).toBeVisible();
    await expect(header.getByText("CDRRMO Personnel")).toBeVisible();

    // Body content assertions
    const main = page.locator("main");
    await expect(main.getByText("CDRRMO Personnel", { exact: true })).toBeVisible();
    await expect(main.getByRole("heading", { name: "Welcome, CDRRMO Officer" })).toBeVisible();
    await expect(main.getByText("Monitor weather, manage class suspension advisories, and follow up on notifications.")).toBeVisible();
    await expect(main.getByRole("heading", { name: "Live weather & risk monitoring" })).toBeVisible();
    await expect(main.getByRole("heading", { name: "Class suspension advisories awaiting review" })).toBeVisible();

    // Sign out
    await signOut(page);
  });
});

test.describe("AGAP Role-Based Dashboard - IT Staff", () => {
  test("renders IT staff header and System health overview", async ({ page }) => {
    await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");

    // Header nav assertions
    const header = page.locator("header");
    await expect(header).toBeVisible();
    await expect(header.getByLabel("AGAP dashboard home")).toBeVisible();
    await expect(header.getByRole("link", { name: "Dashboard", exact: true })).toBeVisible();
    await expect(header.getByRole("link", { name: "Weather" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Announcements" })).toBeHidden();
    await expect(header.getByRole("link", { name: "Reviews" })).toBeHidden();
    await expect(header.getByRole("link", { name: "Records" })).toBeHidden();
    await expect(header.getByRole("link", { name: /Notifications/ })).toBeHidden();
    await expect(header.getByRole("link", { name: "Account requests" })).toBeHidden();
    await expect(header.getByRole("link", { name: "Users" })).toBeHidden();
    await expect(header.getByRole("link", { name: "Roles" })).toBeHidden();
    await expect(header.getByRole("link", { name: "Monitoring", exact: true })).toBeVisible();
    await expect(header.getByRole("link", { name: "Activity", exact: true })).toBeVisible();
    await expect(header.getByText("IT Staff").first()).toBeVisible();

    // Body content assertions
    const main = page.locator("main");
    await expect(main.getByText("Technical operations")).toBeVisible();
    await expect(main.getByRole("heading", { level: 1, name: "System health" })).toBeVisible();
    await expect(main.getByText("Monitor service status, security events, and maintenance.")).toBeVisible();
    await expect(main.getByRole("heading", { name: "Quick links" })).toBeVisible();

    // Sign out
    await signOut(page);
  });
});

test.describe("AGAP Role-Based Dashboard - Super Administrator", () => {
  test("renders Super Admin header, pending requests card, and navigation links", async ({ page }) => {
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");

    // Header nav assertions
    const header = page.locator("header");
    await expect(header).toBeVisible();
    await expect(header.getByLabel("AGAP dashboard home")).toBeVisible();
    await expect(header.getByRole("link", { name: "Dashboard", exact: true })).toBeVisible();
    await expect(header.getByRole("link", { name: "Weather" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Announcements" })).toBeHidden();
    await expect(header.getByRole("link", { name: "Reviews" })).toBeHidden();
    await expect(header.getByRole("link", { name: "Records" })).toBeVisible();
    await expect(header.getByRole("link", { name: /Notifications/ })).toBeHidden();
    await expect(header.getByRole("link", { name: "Account requests" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Users" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Roles" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Monitoring", exact: true })).toBeVisible();
    await expect(header.getByRole("link", { name: "Activity", exact: true })).toBeVisible();
    await expect(header.getByText("System Administrator")).toBeVisible();
    await expect(header.getByText("Super Administrator")).toBeVisible();

    // Body content assertions
    const main = page.locator("main");
    await expect(main.getByText("Super Administrator")).toBeVisible();
    await expect(main.getByRole("heading", { name: "Welcome, System Administrator" })).toBeVisible();
    await expect(main.getByText("Manage who can access the portal and keep an eye on what happens in it.")).toBeVisible();
    await expect(main.getByText("Pending account requests")).toBeVisible();

    // Test navigation to Account requests via card link
    const cardLink = main.getByRole("link", { name: "Review account requests" });
    await expect(cardLink).toBeVisible();
    await cardLink.click();
    await expect(page).toHaveURL(/\/dashboard\/requests$/);

    // Test navigation back to dashboard via AGAP logo in header
    await header.getByLabel("AGAP dashboard home").click();
    await expect(page).toHaveURL(/\/dashboard$/);

    // Test navigation to Account requests via header link
    await header.getByRole("link", { name: "Account requests" }).click();
    await expect(page).toHaveURL(/\/dashboard\/requests$/);

    // Test navigation back via Dashboard link in header
    await header.getByRole("link", { name: "Dashboard", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    // Sign out
    await signOut(page);
  });
});
