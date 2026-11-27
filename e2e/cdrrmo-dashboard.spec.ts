import { test, expect, Page } from "@playwright/test";

// Helper to log in demo accounts
async function loginAs(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 10000 });
}

// Helper to sign out
async function signOut(page: Page) {
  const signOutBtn = page.getByRole("button", { name: "Sign out" });
  if (await signOutBtn.isVisible()) {
    await signOutBtn.click();
    await expect(page).toHaveURL(/\/login$/, { timeout: 10000 });
  }
  await page.context().clearCookies();
}

test.beforeEach(async ({ context }) => {
  await context.clearCookies();
});

test.describe("CDRRMO Dashboard - Weather & Risk Monitoring Widgets", () => {
  test("displays live weather metrics, city risk level, PAGASA warnings, forecast, and flood-prone barangays", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");

    const main = page.locator("main");

    // Header & description
    await expect(main.getByText("CDRRMO Personnel", { exact: true })).toBeVisible();
    await expect(main.getByRole("heading", { name: "Welcome, CDRRMO Officer" })).toBeVisible();
    await expect(main.getByText("Monitor weather, manage class suspension advisories, and follow up on notifications.")).toBeVisible();

    // Weather section
    await expect(main.getByRole("heading", { name: "Live weather & risk monitoring" })).toBeVisible();
    await expect(main.getByText(/Dasmariñas.*Updated/).first()).toBeVisible();

    // City risk card
    const cityRiskBadge = page.getByTestId("city-risk");
    await expect(cityRiskBadge).toBeVisible();
    await expect(cityRiskBadge).toHaveText(/Low|Moderate|High|Critical/);

    // Current conditions card
    const currentConditions = page.locator("div.p-5", { has: page.getByRole("heading", { name: "Current conditions" }) });
    await expect(currentConditions).toBeVisible();
    await expect(currentConditions.getByText(/°C/).first()).toBeVisible();
    await expect(currentConditions.getByText("Rainfall")).toBeVisible();
    await expect(currentConditions.getByText("Wind")).toBeVisible();
    await expect(currentConditions.getByText("Heat index")).toBeVisible();
    await expect(currentConditions.getByText("Humidity")).toBeVisible();

    // PAGASA warnings card
    await expect(page.getByRole("heading", { name: "PAGASA warnings", exact: true })).toBeVisible();

    // Hourly forecast & flood-prone barangays
    await expect(page.getByRole("heading", { name: "Next 6 hours", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Flood-prone barangays", exact: true })).toBeVisible();

    await signOut(page);
  });
});

test.describe("CDRRMO Dashboard - Advisory Creation & Editing Workflow", () => {
  test("validates required fields, creates a new draft advisory, and saves edits", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");

    const main = page.locator("main");

    // Verify Pending Advisories widget section
    await expect(main.getByRole("heading", { name: "Class suspension advisories awaiting review" })).toBeVisible();

    // Click "New advisory" button
    const newAdvisoryBtn = main.getByRole("link", { name: "New advisory" });
    await expect(newAdvisoryBtn).toBeVisible();
    await newAdvisoryBtn.click();
    await expect(page).toHaveURL(/\/dashboard\/advisories\/new$/);

    // Verify New Advisory page header
    await expect(page.getByRole("heading", { name: "New advisory" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to dashboard" })).toBeVisible();

    // 1. Validation check: submit empty form
    await page.getByRole("button", { name: "Save advisory" }).click();
    await expect(page.getByText("Enter a title of at least 5 characters.")).toBeVisible();
    await expect(page.getByText("Enter a message of at least 20 characters.")).toBeVisible();

    // 2. Fill valid draft advisory
    const testTitle = `QA Suspension Advisory ${Date.now()}`;
    await page.getByLabel("Title").fill(testTitle);
    await page.getByLabel("Levels covered").selectOption("preschool_to_high_school");
    await page.getByLabel("Coverage").fill("Citywide - Dasmariñas");
    await page.getByLabel("Message").fill("Classes from preschool to senior high school are suspended due to heavy monsoon rains.");

    // Submit form
    await page.getByRole("button", { name: "Save advisory" }).click();

    // Confirm redirected back to dashboard
    await expect(page).toHaveURL(/\/dashboard$/);

    // Verify the new draft advisory is visible in the pending list
    const advisoryCard = page.locator("li", { has: page.getByRole("heading", { name: testTitle }) });
    await expect(advisoryCard).toBeVisible();
    await expect(advisoryCard.getByText("Citywide - Dasmariñas")).toBeVisible();

    // 3. Edit Advisory workflow
    const editLink = page.getByRole("link", { name: `Edit ${testTitle}` });
    await expect(editLink).toBeVisible();
    await editLink.click();
    await expect(page).toHaveURL(/\/dashboard\/advisories\/.*\/edit$/);

    await expect(page.getByRole("heading", { name: /Edit (advisory|announcement)/ })).toBeVisible();
    await expect(page.getByLabel("Title")).toHaveValue(testTitle);

    // Update title
    const updatedTitle = `${testTitle} (Updated)`;
    await page.getByLabel("Title").fill(updatedTitle);
    await page.getByRole("button", { name: "Save changes" }).click();

    // Confirm redirected back to dashboard with updated title
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(main.getByRole("heading", { name: updatedTitle })).toBeVisible();

    await signOut(page);
  });
});

test.describe("CDRRMO Dashboard - Publish and Cancel Advisory Actions", () => {
  test("publishes an advisory and verifies tracker status and notification update", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");

    const main = page.locator("main");

    // Create a new advisory to publish
    const publishTitle = `QA Advisory To Publish ${Date.now()}`;
    await main.getByRole("link", { name: "New advisory" }).click();
    await page.getByLabel("Title").fill(publishTitle);
    await page.getByLabel("Coverage").fill("Citywide");
    await page.getByLabel("Message").fill("Classes are suspended immediately citywide due to continuous heavy rainfall.");
    await page.getByRole("button", { name: "Save advisory" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    // Verify it is in pending list
    await expect(main.getByRole("heading", { name: publishTitle })).toBeVisible();

    // Click "Publish now"
    const publishBtn = page.getByRole("button", { name: `Publish ${publishTitle} now` });
    await expect(publishBtn).toBeVisible();
    await publishBtn.click();

    // Advisory should no longer be pending
    const pendingSection = page.locator("section[aria-labelledby='advisories-heading']");
    await expect(pendingSection.getByRole("heading", { name: publishTitle })).toHaveCount(0);

    // Advisory should now be listed in Recent announcements with delivery channels
    const announcementsSection = page.locator("section[aria-labelledby='announcements-heading']");
    await expect(announcementsSection.getByRole("heading", { name: publishTitle })).toBeVisible();
    await expect(announcementsSection.getByText("Published", { exact: false }).first()).toBeVisible();

    // Inbox notification for publication should appear
    const inboxSection = page.locator("section[aria-labelledby='inbox-heading']");
    await expect(inboxSection.getByText("Advisory published").first()).toBeVisible();

    await signOut(page);
  });

  test("cancels an advisory and moves it to tracker with cancelled status", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");

    const main = page.locator("main");

    // Create a new advisory to cancel
    const cancelTitle = `QA Advisory To Cancel ${Date.now()}`;
    await main.getByRole("link", { name: "New advisory" }).click();
    await page.getByLabel("Title").fill(cancelTitle);
    await page.getByLabel("Coverage").fill("Citywide");
    await page.getByLabel("Message").fill("Draft advisory created for cancellation testing in automated QA suite.");
    await page.getByRole("button", { name: "Save advisory" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    // Verify it is in pending list
    await expect(main.getByRole("heading", { name: cancelTitle })).toBeVisible();

    // Click "Cancel"
    const cancelBtn = page.getByRole("button", { name: `Cancel ${cancelTitle}` });
    await expect(cancelBtn).toBeVisible();
    await cancelBtn.click();

    // Advisory should no longer be pending
    const pendingSection = page.locator("section[aria-labelledby='advisories-heading']");
    await expect(pendingSection.getByRole("heading", { name: cancelTitle })).toHaveCount(0);

    // Advisory should appear in Recent announcements marked Cancelled
    const announcementsSection = page.locator("section[aria-labelledby='announcements-heading']");
    await expect(announcementsSection.getByRole("heading", { name: cancelTitle })).toBeVisible();
    await expect(announcementsSection.getByText("Cancelled", { exact: false }).first()).toBeVisible();

    await signOut(page);
  });
});

test.describe("CDRRMO Dashboard - Inbox Notifications", () => {
  test("displays notifications list and allows marking notifications as read", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");

    const inboxSection = page.locator("section[aria-labelledby='inbox-heading']");
    await expect(inboxSection).toBeVisible();
    await expect(inboxSection.getByRole("heading", { name: /Inbox/ })).toBeVisible();

    // Check if unread notifications exist with "Mark all as read" button
    const markAllBtn = inboxSection.getByRole("button", { name: "Mark all as read" });
    if (await markAllBtn.isVisible()) {
      await markAllBtn.click();
      // After marking all as read, markAllBtn should be hidden
      await expect(markAllBtn).toBeHidden();
    }

    await signOut(page);
  });
});

test.describe("CDRRMO Advisory Routes - Access Control (RBAC)", () => {
  test("redirects unauthenticated users to login when visiting advisory creation", async ({ page }) => {
    await page.goto("/dashboard/advisories/new");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("redirects IT staff to unauthorized page when visiting advisory creation", async ({ page }) => {
    await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");
    await page.goto("/dashboard/advisories/new");
    await expect(page).toHaveURL(/\/unauthorized$/);
    await page.getByRole("link", { name: "Back to dashboard" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await signOut(page);
  });

  test("redirects super admin to unauthorized page when visiting advisory creation", async ({ page }) => {
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    await page.goto("/dashboard/advisories/new");
    await expect(page).toHaveURL(/\/unauthorized$/);
    await page.getByRole("link", { name: "Back to dashboard" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await signOut(page);
  });
});
