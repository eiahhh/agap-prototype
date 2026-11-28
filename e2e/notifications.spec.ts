import { test, expect, Page } from "@playwright/test";

// Helper to log in demo accounts
async function loginAs(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  const signInBtn = page.getByRole("button", { name: "Sign in" });
  await expect(signInBtn).toBeEnabled();
  await signInBtn.click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 10000 });
  await expect(page.locator("header").getByRole("button", { name: "Sign out" })).toBeVisible();
}

// Helper to sign out cleanly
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

test.describe("AGAP Notifications - Header Navigation & Route Access (RBAC)", () => {
  test("allows CDRRMO personnel (Officer and Head) to navigate to Notifications via header nav and inbox widget", async ({ page }) => {
    // 1. CDRRMO Officer
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");

    const header = page.locator("header");
    const notificationsLink = header.getByRole("link", { name: /Notifications/ });
    await expect(notificationsLink).toBeVisible();
    await notificationsLink.click();

    await expect(page).toHaveURL(/\/dashboard\/notifications$/);
    const main = page.locator("main");
    await expect(main.getByRole("heading", { name: "Inbox" })).toBeVisible();
    await expect(main.getByText("Notifications", { exact: true }).first()).toBeVisible();

    // 2. Test navigation via Dashboard Inbox widget 'View all' link
    await page.goto("/dashboard");
    const inboxWidget = page.locator("section[aria-labelledby='inbox-heading']");
    await expect(inboxWidget).toBeVisible();
    const viewAllLink = inboxWidget.getByRole("link", { name: "View all" });
    await expect(viewAllLink).toBeVisible();
    await viewAllLink.click();
    await expect(page).toHaveURL(/\/dashboard\/notifications$/);
    await expect(page.locator("main").getByRole("heading", { name: "Inbox" })).toBeVisible();

    await signOut(page);

    // 3. CDRRMO Head
    await loginAs(page, "head@cdrrmo.gov.ph", "Head@2026");
    const headHeader = page.locator("header");
    const headNotificationsLink = headHeader.getByRole("link", { name: /Notifications/ });
    await expect(headNotificationsLink).toBeVisible();
    await headNotificationsLink.click();
    await expect(page).toHaveURL(/\/dashboard\/notifications$/);
    await expect(page.locator("main").getByRole("heading", { name: "Inbox" })).toBeVisible();

    await signOut(page);
  });

  test("redirects unauthenticated visitors to /login when visiting /dashboard/notifications", async ({ page }) => {
    await page.goto("/dashboard/notifications");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "Sign in to AGAP" })).toBeVisible();
  });

  test("redirects IT Staff to /unauthorized when visiting /dashboard/notifications and hides header link", async ({ page }) => {
    await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");

    const header = page.locator("header");
    await expect(header.getByRole("link", { name: /Notifications/ })).toBeHidden();

    await page.goto("/dashboard/notifications");
    await expect(page).toHaveURL(/\/unauthorized$/);
    await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();

    await signOut(page);
  });

  test("redirects Super Admin to /unauthorized when visiting /dashboard/notifications and hides header link", async ({ page }) => {
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");

    const header = page.locator("header");
    await expect(header.getByRole("link", { name: /Notifications/ })).toBeHidden();

    await page.goto("/dashboard/notifications");
    await expect(page).toHaveURL(/\/unauthorized$/);
    await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();

    await signOut(page);
  });
});

test.describe("AGAP Notifications - Page Shell, Filtering & Day Grouping", () => {
  test("displays page header, description, day groupings, and filters by type chips", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await page.goto("/dashboard/notifications");

    const main = page.locator("main");

    // Header & description
    await expect(main.getByText("Notifications", { exact: true }).first()).toBeVisible();
    await expect(main.getByRole("heading", { name: "Inbox" })).toBeVisible();
    await expect(
      main.getByText("Weather alerts, advisory and review updates, delivery problems and system notices.")
    ).toBeVisible();

    // Day grouping headers (e.g. Today, Yesterday)
    await expect(main.getByRole("heading", { name: "Today" })).toBeVisible();

    // Type filter navigation
    const typeNav = main.getByRole("navigation", { name: "Notification type" });
    await expect(typeNav).toBeVisible();

    // 1. All tab (default active)
    const allTab = typeNav.getByRole("link", { name: "All", exact: true });
    await expect(allTab).toBeVisible();
    await expect(allTab).toHaveAttribute("aria-current", "page");

    // 2. Weather alert filter
    const weatherTab = typeNav.getByRole("link", { name: "Weather alert" });
    await expect(weatherTab).toBeVisible();
    await weatherTab.click();
    await expect(page).toHaveURL(/\/dashboard\/notifications\?kind=weather$/);
    await expect(weatherTab).toHaveAttribute("aria-current", "page");

    // Verify weather notifications are present and delivery notifications are filtered out
    await expect(main.getByText("PAGASA raised a Yellow Rainfall Warning")).toBeVisible();
    await expect(main.getByText("Facebook post failed")).toHaveCount(0);

    // 3. Advisory filter
    const advisoryTab = typeNav.getByRole("link", { name: "Advisory" });
    await expect(advisoryTab).toBeVisible();
    await advisoryTab.click();
    await expect(page).toHaveURL(/\/dashboard\/notifications\?kind=advisory$/);
    await expect(advisoryTab).toHaveAttribute("aria-current", "page");
    await expect(main.getByText("Advisory scheduled for publishing")).toBeVisible();

    // 4. Delivery filter
    const deliveryTab = typeNav.getByRole("link", { name: "Delivery" });
    await expect(deliveryTab).toBeVisible();
    await deliveryTab.click();
    await expect(page).toHaveURL(/\/dashboard\/notifications\?kind=delivery$/);
    await expect(deliveryTab).toHaveAttribute("aria-current", "page");
    await expect(main.getByText("Facebook post failed")).toBeVisible();

    // 5. System filter
    const systemTab = typeNav.getByRole("link", { name: "System" });
    await expect(systemTab).toBeVisible();
    await systemTab.click();
    await expect(page).toHaveURL(/\/dashboard\/notifications\?kind=system$/);
    await expect(systemTab).toHaveAttribute("aria-current", "page");
    await expect(main.getByText("SMS gateway maintenance tonight")).toBeVisible();

    // 6. Return to All
    await allTab.click();
    await expect(page).toHaveURL(/\/dashboard\/notifications$/);
    await expect(allTab).toHaveAttribute("aria-current", "page");

    // 7. Toggle Unread only
    const unreadToggle = main.getByRole("link", { name: /Unread only/ });
    await expect(unreadToggle).toBeVisible();
    await unreadToggle.click();
    await expect(page).toHaveURL(/unread=1/);
    await expect(unreadToggle).toHaveAttribute("aria-pressed", "true");

    // Toggle off Unread only
    await unreadToggle.click();
    await expect(page).toHaveURL(/\/dashboard\/notifications$/);

    await signOut(page);
  });
});

test.describe("AGAP Notifications - Read / Unread Status Toggles & Bulk Actions", () => {
  test("toggles read/unread state on individual notifications and marks all as read", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await page.goto("/dashboard/notifications");

    const main = page.locator("main");

    // Find the Yellow Warning notification
    const yellowNotification = main.locator("li").filter({ hasText: "PAGASA raised a Yellow Rainfall Warning" });
    await expect(yellowNotification).toBeVisible();

    // If currently unread, toggle to read then back
    const markReadBtn = yellowNotification.getByRole("button", { name: /Mark .* as read/ });
    if (await markReadBtn.isVisible()) {
      await markReadBtn.click();
      await expect(yellowNotification.getByText("● Unread")).toHaveCount(0);
      const markUnreadBtn = yellowNotification.getByRole("button", { name: /Mark .* as unread/ });
      await expect(markUnreadBtn).toBeVisible();
      await markUnreadBtn.click();
      await expect(yellowNotification.getByText("● Unread")).toBeVisible();
    }

    // Test 'Mark all as read' bulk action if button is visible
    const markAllReadBtn = main.getByRole("button", { name: "Mark all as read" });
    if (await markAllReadBtn.isVisible()) {
      await markAllReadBtn.click();
      await expect(main.getByRole("link", { name: "Unread only (0)" })).toBeVisible();
      await expect(main.getByRole("button", { name: "Mark all as read" })).toHaveCount(0);
      await expect(main.getByText("● Unread")).toHaveCount(0);
    }

    // Restore Yellow warning back to unread for subsequent test isolation
    const restoreUnreadBtn = yellowNotification.getByRole("button", { name: /Mark .* as unread/ });
    if (await restoreUnreadBtn.isVisible()) {
      await restoreUnreadBtn.click();
      await expect(yellowNotification.getByText("● Unread")).toBeVisible();
    }

    await signOut(page);
  });
});

test.describe("AGAP Notifications - Clear & Restore Lifecycle", () => {
  test("clears individual notifications, views cleared list, and restores them", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await page.goto("/dashboard/notifications");

    const main = page.locator("main");

    // 1. Clear an individual notification (SMS gateway maintenance)
    const maintenanceTitle = "SMS gateway maintenance tonight";
    const maintenanceItem = main.locator("li").filter({ hasText: maintenanceTitle });
    await expect(maintenanceItem).toBeVisible();

    const clearBtn = maintenanceItem.getByRole("button", { name: `Clear “${maintenanceTitle}”` });
    await expect(clearBtn).toBeVisible();
    await clearBtn.click();

    // It disappears from the main inbox
    await expect(main.locator("li").filter({ hasText: maintenanceTitle })).toHaveCount(0);

    // 2. Navigate to Cleared view
    const clearedLink = main.getByRole("link", { name: "Cleared" });
    await expect(clearedLink).toBeVisible();
    await clearedLink.click();
    await expect(page).toHaveURL(/cleared=1/);

    // Notification is listed in Cleared view
    const clearedItem = main.locator("li").filter({ hasText: maintenanceTitle });
    await expect(clearedItem).toBeVisible();

    // 3. Restore the notification
    const restoreBtn = clearedItem.getByRole("button", { name: `Restore “${maintenanceTitle}”` });
    await expect(restoreBtn).toBeVisible();
    await restoreBtn.click();

    // Item leaves Cleared view
    await expect(main.locator("li").filter({ hasText: maintenanceTitle })).toHaveCount(0);

    // 4. Return to Inbox and verify it's back
    await main.getByRole("link", { name: "Back to inbox" }).click();
    await expect(page).toHaveURL(/\/dashboard\/notifications$/);
    await expect(main.locator("li").filter({ hasText: maintenanceTitle })).toBeVisible();

    await signOut(page);
  });
});

test.describe("AGAP Notifications - Deep Links (Open action)", () => {
  test("clicking Open on a notification navigates to the associated page", async ({ page }) => {
    await loginAs(page, "head@cdrrmo.gov.ph", "Head@2026");
    await page.goto("/dashboard/notifications");

    const main = page.locator("main");

    // Weather notification has link to /dashboard/weather
    const weatherItem = main.locator("li").filter({ hasText: "PAGASA raised a Yellow Rainfall Warning" });
    await expect(weatherItem).toBeVisible();
    const openWeatherLink = weatherItem.getByRole("link", { name: /Open “PAGASA raised a Yellow Rainfall Warning”/ });
    await expect(openWeatherLink).toBeVisible();
    await openWeatherLink.click();

    await expect(page).toHaveURL(/\/dashboard\/weather$/);

    // Return to notifications
    await page.goto("/dashboard/notifications");

    // Advisory notification has link to announcements
    const advisoryItem = main.locator("li").filter({ hasText: "Advisory scheduled for publishing" });
    await expect(advisoryItem).toBeVisible();
    const openAdvisoryLink = advisoryItem.getByRole("link", { name: /Open “Advisory scheduled for publishing”/ });
    await expect(openAdvisoryLink).toBeVisible();
    await openAdvisoryLink.click();

    await expect(page).toHaveURL(/\/dashboard\/announcements\?tab=scheduled$/);

    await signOut(page);
  });
});

test.describe("AGAP Notifications - Per-Officer Read State Isolation", () => {
  test("marking notifications read by one officer does not affect another officer's unread state", async ({ page }) => {
    test.slow();

    // 1. Officer logs in and marks all notifications as read
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await page.goto("/dashboard/notifications");

    const markAllBtn = page.getByRole("button", { name: "Mark all as read" });
    if (await markAllBtn.isVisible()) {
      await markAllBtn.click();
      // Wait for the button to disappear (page rerenders after server action)
      await expect(markAllBtn).toHaveCount(0, { timeout: 10000 });
    }
    // Regardless of whether we clicked, no ● Unread badges should remain for this officer
    await expect(page.locator("main").getByText("● Unread")).toHaveCount(0, { timeout: 10000 });
    await signOut(page);

    // 2. Head logs in — their unread notifications must remain intact!
    await loginAs(page, "head@cdrrmo.gov.ph", "Head@2026");
    await page.goto("/dashboard/notifications");

    // Head still has at least one unread notification (Yellow Rainfall Warning — read_by: {} means unread for everyone)
    const headYellowNotice = page.locator("li").filter({ hasText: "PAGASA raised a Yellow Rainfall Warning" });
    await expect(headYellowNotice).toBeVisible();
    await expect(headYellowNotice.getByText("● Unread")).toBeVisible();

    await signOut(page);
  });
});

test.describe("AGAP Notifications - Preferences & Muting Types", () => {
  test("mutes notification type, verifies Muted tag and exclusion from unread counts, then unmutes", async ({ page }) => {
    test.slow();

    await loginAs(page, "head@cdrrmo.gov.ph", "Head@2026");
    await page.goto("/dashboard/notifications");

    const settingsSection = page.locator("section[aria-label='Notification settings']");
    await expect(settingsSection).toBeVisible();
    await expect(settingsSection.getByRole("group", { name: "Notification settings" })).toBeVisible();

    // 1. Uncheck "Delivery" notification type checkbox to mute it.
    // Click the visible <label> rather than the appearance-none <input> —
    // labels are always rendered with text and are more reliably clickable on mobile viewports.
    const deliveryLabel = settingsSection.locator("label[for='notify-delivery']");
    await expect(deliveryLabel).toBeVisible();
    const deliveryCheckbox = settingsSection.locator("input[type='checkbox'][value='delivery']");
    await expect(deliveryCheckbox).toBeChecked();
    await deliveryLabel.click({ force: true });
    await expect(deliveryCheckbox).not.toBeChecked({ timeout: 5000 });

    // Save preferences
    await settingsSection.getByRole("button", { name: "Save settings" }).click({ force: true });
    await expect(settingsSection.getByRole("status")).toHaveText("Settings saved.");

    // 2. Verify delivery notification now displays "· Muted" tag on notifications page
    const deliveryItem = page.locator("li").filter({ hasText: "Facebook post failed" });
    await expect(deliveryItem).toBeVisible();
    await expect(deliveryItem.getByText("· Muted")).toBeVisible();

    // 3. Verify on Dashboard that muted delivery notification is excluded from dashboard inbox
    await page.goto("/dashboard");
    const dashboardInbox = page.locator("section[aria-labelledby='inbox-heading']");
    await expect(dashboardInbox.getByText("Facebook post failed")).toHaveCount(0);

    // 4. Restore setting: re-check Delivery and save.
    // After navigating back, wait for the settings section to be visible (client component must hydrate).
    await page.goto("/dashboard/notifications");
    const restoreSection = page.locator("section[aria-label='Notification settings']");
    await expect(restoreSection).toBeVisible({ timeout: 15000 });
    const restoreLabel = restoreSection.locator("label[for='notify-delivery']");
    await expect(restoreLabel).toBeVisible({ timeout: 10000 });
    const deliveryCheckboxRestore = restoreSection.locator("input[type='checkbox'][value='delivery']");
    await restoreLabel.click({ force: true });
    await expect(deliveryCheckboxRestore).toBeChecked({ timeout: 5000 });
    await restoreSection.getByRole("button", { name: "Save settings" }).click({ force: true });
    await expect(restoreSection.getByRole("status")).toHaveText("Settings saved.");

    // Muted tag is removed
    await expect(page.locator("li").filter({ hasText: "Facebook post failed" }).getByText("· Muted")).toHaveCount(0);

    await signOut(page);
  });
});
