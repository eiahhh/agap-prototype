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

test.describe("AGAP Announcements - Page Shell & Navigation", () => {
  test("allows CDRRMO personnel to navigate to Announcements via header nav", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");

    const header = page.locator("header");
    const announcementsLink = header.getByRole("link", { name: "Announcements" });
    await expect(announcementsLink).toBeVisible();
    await announcementsLink.click();

    await expect(page).toHaveURL(/\/dashboard\/announcements$/);

    const main = page.locator("main");
    await expect(main.getByText("Announcement management", { exact: true })).toBeVisible();
    await expect(main.getByRole("heading", { name: "Class suspension notices" })).toBeVisible();
    await expect(
      main.getByText("Draft, schedule, publish, update and archive official LGU class suspension notices.")
    ).toBeVisible();

    const newBtn = main.getByRole("link", { name: "New announcement" });
    await expect(newBtn).toBeVisible();
    await expect(newBtn).toHaveAttribute("href", "/dashboard/advisories/new?return_to=/dashboard/announcements");

    await signOut(page);
  });
});

test.describe("AGAP Announcements - Status Tabs & Search Filter", () => {
  test("filters notices by status tabs and search queries", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await page.goto("/dashboard/announcements");

    const main = page.locator("main");
    const tabNav = main.getByRole("navigation", { name: "Announcement status" });
    await expect(tabNav).toBeVisible();

    // 1. Drafts Tab
    const draftsTab = tabNav.getByRole("link", { name: /Drafts/ });
    await expect(draftsTab).toBeVisible();
    await draftsTab.click();
    await expect(page).toHaveURL(/\/dashboard\/announcements\?tab=draft$/);
    await expect(draftsTab).toHaveAttribute("aria-current", "page");

    // 2. Scheduled Tab
    const scheduledTab = tabNav.getByRole("link", { name: /Scheduled/ });
    await expect(scheduledTab).toBeVisible();
    await scheduledTab.click();
    await expect(page).toHaveURL(/\/dashboard\/announcements\?tab=scheduled$/);
    await expect(scheduledTab).toHaveAttribute("aria-current", "page");

    // 3. Published Tab
    const publishedTab = tabNav.getByRole("link", { name: /Published/ });
    await expect(publishedTab).toBeVisible();
    await publishedTab.click();
    await expect(page).toHaveURL(/\/dashboard\/announcements\?tab=published$/);
    await expect(publishedTab).toHaveAttribute("aria-current", "page");

    // 4. Cancelled Tab
    const cancelledTab = tabNav.getByRole("link", { name: /Cancelled/ });
    await expect(cancelledTab).toBeVisible();
    await cancelledTab.click();
    await expect(page).toHaveURL(/\/dashboard\/announcements\?tab=cancelled$/);
    await expect(cancelledTab).toHaveAttribute("aria-current", "page");

    // 5. Archived Tab
    const archivedTab = tabNav.getByRole("link", { name: /Archived/ });
    await expect(archivedTab).toBeVisible();
    await archivedTab.click();
    await expect(page).toHaveURL(/\/dashboard\/announcements\?tab=archived$/);
    await expect(archivedTab).toHaveAttribute("aria-current", "page");

    // 6. Return to All Tab
    const allTab = tabNav.getByRole("link", { name: /^All/ });
    await expect(allTab).toBeVisible();
    await allTab.click();
    await expect(page).toHaveURL(/\/dashboard\/announcements$/);
    await expect(allTab).toHaveAttribute("aria-current", "page");

    // 5. Search filtering
    const searchInput = main.getByPlaceholder("Search title, area or message");
    await searchInput.fill("rainfall");
    await main.getByRole("button", { name: "Search" }).click();

    await expect(page).toHaveURL(/q=rainfall/);
    await expect(main.getByText(/results? for “rainfall”/)).toBeVisible();

    // Clear search
    const clearLink = main.getByRole("link", { name: "Clear search" });
    await expect(clearLink).toBeVisible();
    await clearLink.click();
    await expect(page).toHaveURL(/\/dashboard\/announcements$/);

    await signOut(page);
  });
});

test.describe("AGAP Announcements - Creation, Detail View & Return-To Flow", () => {
  test("creates new notice with return_to and views notice details", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await page.goto("/dashboard/announcements");

    // Click "New announcement"
    await page.getByRole("link", { name: "New announcement" }).click();
    await expect(page).toHaveURL(/\/dashboard\/advisories\/new\?return_to=\/dashboard\/announcements/);

    // Verify back link points back to announcements
    const backLink = page.getByRole("link", { name: "Back to announcements" });
    await expect(backLink).toBeVisible();

    // Fill valid notice form
    const noticeTitle = `QA Suspension Notice ${Date.now()}`;
    await page.getByLabel("Title").fill(noticeTitle);
    await page.getByLabel("Levels covered").selectOption("preschool_to_high_school");
    await page.getByLabel("Coverage").fill("Dasmariñas Central");
    await page.getByLabel("Message").fill("Classes are suspended due to severe weather alerts issued for Dasmariñas.");
    await page.getByRole("button", { name: "Save advisory" }).click();

    // Verifies redirect directly back to /dashboard/announcements
    await expect(page).toHaveURL(/\/dashboard\/announcements$/);

    // Verify notice is listed
    const noticeHeading = page.getByRole("heading", { name: noticeTitle });
    await expect(noticeHeading).toBeVisible();

    // Click into detail page
    const detailLink = noticeHeading.getByRole("link");
    await detailLink.click();
    await expect(page).toHaveURL(/\/dashboard\/announcements\/[a-zA-Z0-9_-]+$/);

    // Verify detail page elements
    const main = page.locator("main");
    await expect(main.getByRole("heading", { name: noticeTitle })).toBeVisible();
    await expect(main.getByText("Dasmariñas Central", { exact: true })).toBeVisible();
    const noticeSection = main.getByRole("region", { name: "Notice" });
    await expect(noticeSection).toBeVisible();
    await expect(noticeSection.getByText("Classes are suspended due to severe weather alerts issued for Dasmariñas.")).toBeVisible();

    // History section shows initial draft creation
    await expect(main.getByRole("heading", { name: "History" })).toBeVisible();
    await expect(main.getByText("Drafted").first()).toBeVisible();

    // Test Back to announcements link
    await page.getByRole("link", { name: "Back to announcements" }).click();
    await expect(page).toHaveURL(/\/dashboard\/announcements$/);

    await signOut(page);
  });
});

test.describe("AGAP Announcements - Publish, Update Revisions & Archive Lifecycle", () => {
  test("publishes a pending notice, updates published notice with revisions, and archives/restores it", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await page.goto("/dashboard/announcements");

    // 1. Create a draft notice to publish
    const publishTitle = `QA Notice Lifecycle ${Date.now()}`;
    await page.getByRole("link", { name: "New announcement" }).click();
    await page.getByLabel("Title").fill(publishTitle);
    await page.getByLabel("Coverage").fill("Citywide");
    await page.getByLabel("Message").fill("Initial class suspension notice issued for citywide school districts.");
    await page.getByRole("button", { name: "Save advisory" }).click();
    await expect(page).toHaveURL(/\/dashboard\/announcements$/);

    // Open detail page
    await page.getByRole("link", { name: publishTitle, exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard\/announcements\/[a-zA-Z0-9_-]+$/);

    // 2. Publish now from detail view
    const publishBtn = page.getByRole("button", { name: `Publish ${publishTitle} now` });
    await expect(publishBtn).toBeVisible();
    await publishBtn.click();

    // Verify status becomes Published
    await expect(page.getByText("Published", { exact: true }).first()).toBeVisible();

    // Verify delivery section is now visible
    await expect(page.getByRole("heading", { name: "Delivery" })).toBeVisible();

    // 3. Update notice (Revision workflow)
    const updateNoticeBtn = page.getByRole("link", { name: "Update notice" });
    await expect(updateNoticeBtn).toBeVisible();
    await updateNoticeBtn.click();
    await expect(page).toHaveURL(/\/dashboard\/advisories\/.*\/edit\?return_to=\/dashboard\/announcements/);

    // Verify revision note field exists on published notice form
    await expect(page.getByLabel("What changed?")).toBeVisible();
    await page.getByLabel("Message").fill("Updated: Classes are suspended. Asynchronous and modular learning activated.");
    await page.getByLabel("What changed?").fill("Activated asynchronous learning for all levels");

    // Save update
    await page.getByRole("button", { name: "Update and re-send" }).click();

    // Returns directly back to detail page
    await expect(page).toHaveURL(/\/dashboard\/announcements\/[a-zA-Z0-9_-]+$/);

    // Verify 'Updated' badge is displayed
    await expect(page.getByText("Updated", { exact: true }).first()).toBeVisible();

    // History section records the update with reason
    const historySection = page.locator("section[aria-labelledby='history-heading']");
    await expect(historySection.getByText("Activated asynchronous learning for all levels")).toBeVisible();

    // 4. Archive notice
    const archiveBtn = page.getByRole("button", { name: `Archive ${publishTitle}` });
    await expect(archiveBtn).toBeVisible();
    await archiveBtn.click();

    // Verify Archived badge appears
    await expect(page.getByText("Archived", { exact: true }).first()).toBeVisible();

    // Verify button toggled to Restore
    const restoreBtn = page.getByRole("button", { name: `Restore ${publishTitle}` });
    await expect(restoreBtn).toBeVisible();

    // 5. Check Archived tab on announcements list
    await page.getByRole("link", { name: "Back to announcements" }).click();
    await expect(page).toHaveURL(/\/dashboard\/announcements$/);

    // Navigate to Archived tab
    await page.getByRole("link", { name: /Archived/ }).click();
    await expect(page).toHaveURL(/\/dashboard\/announcements\?tab=archived$/);
    await expect(page.getByRole("heading", { name: publishTitle })).toBeVisible();

    // 6. Restore from list
    const listRestoreBtn = page.getByRole("button", { name: `Restore ${publishTitle}` });
    await expect(listRestoreBtn).toBeVisible();
    await listRestoreBtn.click();

    // Notice restored from archive: verify list under Published tab
    await page.getByRole("link", { name: /Published/ }).click();
    await expect(page).toHaveURL(/\/dashboard\/announcements\?tab=published$/);
    await expect(page.getByRole("heading", { name: publishTitle })).toBeVisible();

    await signOut(page);
  });
});

test.describe("AGAP Announcements - Route Guard & Role-Based Access Control", () => {
  test("redirects unauthenticated visitors to /login", async ({ page }) => {
    await page.goto("/dashboard/announcements");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("redirects IT Staff to /unauthorized when navigating to /dashboard/announcements", async ({ page }) => {
    await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");

    // Verify Announcements link is not present in IT Staff header nav
    const header = page.locator("header");
    await expect(header.getByRole("link", { name: "Announcements" })).toBeHidden();

    // Direct navigation is blocked
    await page.goto("/dashboard/announcements");
    await expect(page).toHaveURL(/\/unauthorized$/);

    // Verify Back to dashboard link works
    await page.getByRole("link", { name: "Back to dashboard" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await signOut(page);
  });

  test("redirects Super Admin to /unauthorized when navigating to /dashboard/announcements", async ({ page }) => {
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");

    // Verify Announcements link is not present in Super Admin header nav
    const header = page.locator("header");
    await expect(header.getByRole("link", { name: "Announcements" })).toBeHidden();

    // Direct navigation is blocked
    await page.goto("/dashboard/announcements");
    await expect(page).toHaveURL(/\/unauthorized$/);

    // Verify Back to dashboard link works
    await page.getByRole("link", { name: "Back to dashboard" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await signOut(page);
  });
});
