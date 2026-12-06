import { test, expect, type Page } from "@playwright/test";

async function loginAs(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
}

test.describe("AGAP IT Staff Dashboard - Role Scope, Health Cards & Live Telemetry", () => {
  test("displays System health header, status badge, and all four health cards with live response timing", async ({
    page,
  }) => {
    await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");

    // Navigate to Weather and back so Response_timer + proxy have completed >= 1 recorded request
    await page.locator("header").getByRole("link", { name: "Weather" }).click();
    await expect(page).toHaveURL(/\/dashboard\/weather/, { timeout: 15000 });
    await page.locator("header").getByRole("link", { name: "Dashboard", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15000 });

    const main = page.locator("main");
    await expect(main.getByText("Technical operations")).toBeVisible({ timeout: 15000 });
    await expect(main.getByRole("heading", { level: 1, name: "System health" })).toBeVisible();
    await expect(main.getByText("Monitor service status, security events, and maintenance.")).toBeVisible();
    await expect(main.getByText(/^(All core services online|Some services need attention)$/)).toBeVisible();

    const healthSection = main.locator("section[aria-labelledby='health-heading']");
    await expect(healthSection).toBeVisible();

    // Card 1: Uptime
    await expect(healthSection.locator("dt", { hasText: "Uptime" })).toBeVisible();
    await expect(healthSection.getByText(/Running since /)).toBeVisible();

    // Card 2: Response time
    await expect(healthSection.locator("dt", { hasText: "Response time" })).toBeVisible();
    await expect(healthSection.getByText(/^\d+ ms$/)).toBeVisible();
    await expect(healthSection.getByText(/^p95 \d+ ms · \d+ page loads? in the last hour$/)).toBeVisible();

    // Card 3: Server errors
    await expect(healthSection.locator("dt", { hasText: "Server errors" })).toBeVisible();
    await expect(healthSection.getByText("None in the last 24 hours")).toBeVisible();

    // Card 4: Failed sign-ins
    await expect(healthSection.locator("dt", { hasText: "Failed sign-ins" })).toBeVisible();

    await signOut(page);
  });

  test("does not render IT Staff widgets for CDRRMO Officer or Super Admin, and blocks signed-out visitors", async ({
    page,
  }) => {
    // 1. Unauthenticated -> /login
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);

    // 2. CDRRMO Officer
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    const main = page.locator("main");
    await expect(main.getByRole("heading", { name: "Welcome, CDRRMO Officer" })).toBeVisible({ timeout: 15000 });
    await expect(main.getByRole("heading", { name: "System health" })).toHaveCount(0);
    await expect(main.getByRole("heading", { name: "Security events" })).toHaveCount(0);
    await expect(main.getByText("System Monitoring", { exact: true })).toHaveCount(0);
    await expect(main.getByText("Maintenance", { exact: true })).toHaveCount(0);
    await signOut(page);

    // 3. Super Administrator
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    await expect(main.getByRole("heading", { name: "Welcome, System Administrator" })).toBeVisible({ timeout: 15000 });
    await expect(main.getByRole("heading", { name: "System health" })).toHaveCount(0);
    await expect(main.getByRole("heading", { name: "Security events" })).toHaveCount(0);
    await expect(main.getByText("System Monitoring", { exact: true })).toHaveCount(0);
    await expect(main.getByText("Maintenance", { exact: true })).toHaveCount(0);
    await signOut(page);
  });
});

test.describe("AGAP IT Staff Dashboard - Security Signals & Quick Links", () => {
  test("groups failed sign-ins, raises high-severity burst alert after 3 attempts, and links to activity details", async ({
    page,
  }) => {
    test.slow();

    const burstEmail = `qa.it.burst.${Date.now()}@cdrrmo.gov.ph`;

    // 1. Trigger 3 failed sign-in attempts for an unknown email (burst alert)
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await page.goto("/login");
      await page.getByLabel("Email address").fill(burstEmail);
      await page.getByLabel("Password", { exact: true }).fill(`WrongPass${attempt}!`);
      await page.getByRole("button", { name: "Sign in" }).click();
      await expect(page.getByText("Incorrect email or password.")).toBeVisible({ timeout: 10000 });
    }

    // 2. Trigger 1 failed sign-in attempt for a real existing account (no "No account" prefix)
    await page.goto("/login");
    await page.getByLabel("Email address").fill("cdrrmo@cdrrmo.gov.ph");
    await page.getByLabel("Password", { exact: true }).fill("WrongPassReal!");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Incorrect email or password.")).toBeVisible({ timeout: 10000 });

    // 3. Open IT Staff dashboard and verify Security events + Failed sign-ins widgets
    await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");
    const main = page.locator("main");

    // Failed sign-ins health card shows >= 4 failed sign-ins
    const failedCard = main.locator("section[aria-labelledby='health-heading'] dt", { hasText: "Failed sign-ins" });
    const failedCount = Number((await failedCard.locator("xpath=following-sibling::dd[1]").textContent())?.trim());
    expect(failedCount).toBeGreaterThanOrEqual(4);

    // Security events shows high-severity burst alert for burstEmail
    const eventsSection = main.locator("section[aria-labelledby='security-events-heading']");
    await expect(eventsSection).toBeVisible({ timeout: 15000 });
    const burstAlertLink = eventsSection
      .getByRole("link", { name: new RegExp(`3 failed sign-ins in 15 minutes.*${burstEmail}`) })
      .first();
    await expect(burstAlertLink).toBeVisible({ timeout: 15000 });
    await expect(burstAlertLink).toContainText("no account with this email");

    // Failed sign-ins card groups unknown email as "3 attempts" with "No account" and existing user without "No account"
    const failedSection = main.locator("section[aria-labelledby='failed-sign-ins-heading']");
    await expect(failedSection).toBeVisible();
    const burstGroupLink = failedSection.getByRole("link", { name: new RegExp(burstEmail) });
    await expect(burstGroupLink).toBeVisible();
    await expect(burstGroupLink).toContainText("3 attempts");
    await expect(burstGroupLink).toContainText("No account · Last");

    const realAccountLink = failedSection.getByRole("link", { name: /cdrrmo@cdrrmo\.gov\.ph/ });
    await expect(realAccountLink).toBeVisible();
    await expect(realAccountLink).not.toContainText("No account");
    await expect(realAccountLink).toContainText(/\d+ attempts?/);

    // Clicking burst alert opens the corresponding activity detail page
    await burstAlertLink.click();
    await expect(page).toHaveURL(/\/dashboard\/activity\/\d+$/, { timeout: 15000 });
    await expect(main.getByRole("heading", { name: "Failed sign-in attempt" })).toBeVisible();

    // Return to /dashboard and verify "View all" goes to /dashboard/activity?category=sign_ins
    await page.goto("/dashboard");
    await failedSection.getByRole("link", { name: "View all" }).click();
    await expect(page).toHaveURL(/\/dashboard\/activity\?category=sign_ins/, { timeout: 15000 });

    // Return to /dashboard and verify "View details" goes to /dashboard/activity
    await page.goto("/dashboard");
    await eventsSection.getByRole("link", { name: "View details" }).click();
    await expect(page).toHaveURL(/\/dashboard\/activity$/, { timeout: 15000 });

    await signOut(page);
  });

  test("surfaces admin role-permission updates in Security events and verifies Quick links", async ({ page }) => {
    test.slow();

    // 1. Super Admin toggles a role permission so a medium-severity "Role permissions changed" alert is recorded
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    await page.goto("/dashboard/roles");
    const exportItSwitch = page.locator("main").getByRole("switch", { name: "Export historical records for IT Staff" });
    await expect(exportItSwitch).toBeVisible({ timeout: 15000 });
    const wasChecked = (await exportItSwitch.getAttribute("aria-checked")) === "true";

    try {
      await exportItSwitch.click({ force: true });
      await page.locator("main").getByRole("button", { name: "Save changes" }).click();
      await expect(page.getByRole("status").filter({ hasText: "Permissions saved. They apply right away." })).toBeVisible({
        timeout: 10000,
      });
      await signOut(page);

      // 2. IT Staff sees the watched admin change under Security events
      await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");
      const main = page.locator("main");
      const eventsSection = main.locator("section[aria-labelledby='security-events-heading']");
      await expect(eventsSection).toBeVisible({ timeout: 15000 });

      const roleAlertLink = eventsSection.getByRole("link", { name: /Role permissions changed/ }).first();
      await expect(roleAlertLink).toBeVisible({ timeout: 15000 });
      await expect(roleAlertLink).toContainText("System Administrator");
      await roleAlertLink.click();
      await expect(page).toHaveURL(/\/dashboard\/activity\/\d+$/, { timeout: 15000 });

      // 3. Back on /dashboard: check Quick links ("System Monitoring" & "Security Logs" links; "Maintenance" coming soon)
      await page.goto("/dashboard");
      const quickLinks = main.locator("section[aria-labelledby='quick-links-heading']");
      await expect(quickLinks).toBeVisible({ timeout: 15000 });

      const monitoringLink = quickLinks.getByRole("link", { name: "System Monitoring" });
      await expect(monitoringLink).toHaveAttribute("href", "/dashboard/monitoring");
      await expect(quickLinks.getByText("Maintenance")).toBeVisible();
      await expect(quickLinks.getByText("Coming soon")).toHaveCount(1);
      await expect(quickLinks.getByRole("link", { name: /Maintenance/ })).toHaveCount(0);

      const securityLogsLink = quickLinks.getByRole("link", { name: "Security Logs" });
      await expect(securityLogsLink).toHaveAttribute("href", "/dashboard/activity");
      await securityLogsLink.click();
      await expect(page).toHaveURL(/\/dashboard\/activity$/, { timeout: 15000 });

      await signOut(page);
    } finally {
      // Restore default IT Staff role permission cleanly even if an assertion failed mid-session
      const signOutBtn = page.getByRole("button", { name: "Sign out" });
      if (await signOutBtn.isVisible().catch(() => false)) {
        await signOut(page);
      }
      await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
      await page.goto("/dashboard/roles");
      const restoreSwitch = page.locator("main").getByRole("switch", { name: "Export historical records for IT Staff" });
      await expect(restoreSwitch).toBeVisible({ timeout: 15000 });
      if (((await restoreSwitch.getAttribute("aria-checked")) === "true") !== wasChecked) {
        await restoreSwitch.click({ force: true });
        await page.locator("main").getByRole("button", { name: "Save changes" }).click();
        await expect(
          page.getByRole("status").filter({ hasText: "Permissions saved. They apply right away." }),
        ).toBeVisible({ timeout: 10000 });
      }
      await signOut(page);
    }
  });
});
