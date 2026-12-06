import { test, expect, Page } from "@playwright/test";

// Helper to log in demo accounts and wait for streamed Account_nav hydration
async function loginAs(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  const signInBtn = page.getByRole("button", { name: "Sign in" });
  await expect(signInBtn).toBeEnabled();
  await signInBtn.click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 10000 });
  await expect(page.locator("header").getByRole("button", { name: "Sign out" })).toBeVisible({ timeout: 10000 });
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

test.describe("AGAP Super Admin Dashboard - Overview, Summary Cards & Role Scope", () => {
  test("displays Portal at a glance summary cards, Quick links, Recent requests and Recent activity for Super Admin", async ({
    page,
  }) => {
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");

    const header = page.locator("header");
    await expect(header.getByRole("link", { name: "Dashboard", exact: true })).toBeVisible();
    await expect(header.getByRole("link", { name: "Weather" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Records" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Account requests" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Users" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Roles" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Monitoring", exact: true })).toBeVisible();
    await expect(header.getByRole("link", { name: "Activity", exact: true })).toBeVisible();
    await expect(header.getByRole("link", { name: "Announcements" })).toBeHidden();
    await expect(header.getByRole("link", { name: "Reviews" })).toBeHidden();
    await expect(header.getByRole("link", { name: /Notifications/ })).toBeHidden();

    const main = page.locator("main");
    await expect(main.getByText("Super Administrator", { exact: true })).toBeVisible({ timeout: 15000 });
    await expect(main.getByRole("heading", { name: "Welcome, System Administrator" })).toBeVisible();
    await expect(
      main.getByText("Manage who can access the portal and keep an eye on what happens in it."),
    ).toBeVisible();

    // 1. Summary cards ("Portal at a glance")
    const summarySection = main.getByRole("region", { name: "Portal at a glance" });
    await expect(summarySection).toBeVisible();
    await expect(summarySection.getByText("Total users", { exact: true })).toBeVisible();
    await expect(summarySection.getByText("Accounts that can sign in")).toBeVisible();
    await expect(summarySection.getByText("Pending account requests", { exact: true })).toBeVisible();
    await expect(summarySection.getByText("Signed in now", { exact: true })).toBeVisible();
    await expect(summarySection.getByText("Users with an open session")).toBeVisible();
    await expect(summarySection.getByText("Password reset requests", { exact: true })).toBeVisible();
    await expect(summarySection.getByText("Handled by IT Staff")).toBeVisible();
    await expect(summarySection.getByRole("link", { name: "Review account requests" })).toHaveAttribute(
      "href",
      "/dashboard/requests",
    );

    // Signed in now must be at least 1 because Super Admin just logged in
    const signedInCountText = await summarySection
      .locator("dt", { hasText: "Signed in now" })
      .locator("xpath=following-sibling::dd[1]")
      .textContent();
    expect(Number(signedInCountText?.trim())).toBeGreaterThanOrEqual(1);

    // Total users must be at least 4 demo accounts
    const totalUsersText = await summarySection
      .locator("dt", { hasText: "Total users" })
      .locator("xpath=following-sibling::dd[1]")
      .textContent();
    expect(Number(totalUsersText?.trim())).toBeGreaterThanOrEqual(4);

    // 2. Recent requests & Recent activity regions are visible
    const recentRequestsSection = main.getByRole("region", { name: "Recent account requests" });
    await expect(recentRequestsSection).toBeVisible();
    await expect(recentRequestsSection.getByRole("link", { name: "View pending" })).toHaveAttribute(
      "href",
      "/dashboard/requests",
    );

    const recentActivitySection = main.getByRole("region", { name: "Recent system activity" });
    await expect(recentActivitySection).toBeVisible();
    await expect(recentActivitySection.getByText("System Administrator").first()).toBeVisible();
    await expect(recentActivitySection.getByText("Signed in").first()).toBeVisible();

    await signOut(page);
  });

  test("does not render Super Admin widgets for CDRRMO Officer or IT Staff", async ({ page }) => {
    // 1. CDRRMO Officer
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    const main = page.locator("main");
    await expect(main.getByRole("heading", { name: "Welcome, CDRRMO Officer" })).toBeVisible({ timeout: 15000 });
    await expect(main.getByRole("region", { name: "Portal at a glance" })).toHaveCount(0);
    await expect(main.getByRole("region", { name: "Quick links" })).toHaveCount(0);
    await expect(main.getByRole("region", { name: "Recent account requests" })).toHaveCount(0);
    await expect(main.getByRole("region", { name: "Recent system activity" })).toHaveCount(0);
    await signOut(page);

    // 2. IT Staff
    await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");
    await expect(main.getByRole("heading", { level: 1, name: "System health" })).toBeVisible({ timeout: 15000 });
    await expect(main.getByRole("region", { name: "Portal at a glance" })).toHaveCount(0);
    await expect(main.getByRole("region", { name: "Recent account requests" })).toHaveCount(0);
    await expect(main.getByRole("region", { name: "Recent system activity" })).toHaveCount(0);
    await expect(main.getByRole("link", { name: /User management|Roles & permissions|Account requests/ })).toHaveCount(0);
    await signOut(page);
  });
});

test.describe("AGAP Super Admin Dashboard - Quick Links Navigation", () => {
  test("renders working Account requests, User management, Roles & permissions, and Records quick links", async ({
    page,
  }) => {
    test.slow();

    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");

    const main = page.locator("main");
    const quickLinks = main.getByRole("region", { name: "Quick links" });
    await expect(quickLinks).toBeVisible({ timeout: 15000 });

    // User management quick link opens /dashboard/users
    const userMgmtQuickLink = quickLinks.getByRole("link", { name: /User management/ });
    await expect(userMgmtQuickLink).toHaveAttribute("href", "/dashboard/users");

    // Roles & permissions quick link now opens /dashboard/roles
    const rolesQuickLink = quickLinks.getByRole("link", { name: /Roles & permissions/ });
    await expect(rolesQuickLink).toHaveAttribute("href", "/dashboard/roles");

    // Click User management quick link
    await userMgmtQuickLink.click();
    await expect(page).toHaveURL(/\/dashboard\/users$/, { timeout: 15000 });
    await expect(page.getByRole("heading", { name: "User management" })).toBeVisible();

    await page.locator("header").getByRole("link", { name: "Dashboard", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    // Click Roles & permissions quick link
    await quickLinks.getByRole("link", { name: /Roles & permissions/ }).click();
    await expect(page).toHaveURL(/\/dashboard\/roles$/, { timeout: 15000 });
    await expect(page.getByRole("heading", { name: "Roles & permissions" })).toBeVisible();

    await page.locator("header").getByRole("link", { name: "Dashboard", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    // Account requests quick link navigates to /dashboard/requests
    const requestsQuickLink = quickLinks.getByRole("link", { name: /Account requests/ });
    await expect(requestsQuickLink).toHaveAttribute("href", "/dashboard/requests");
    await requestsQuickLink.click();
    await expect(page).toHaveURL(/\/dashboard\/requests$/, { timeout: 15000 });
    await expect(page.getByRole("heading", { name: "Account requests" })).toBeVisible();

    // Navigate back and click Records quick link
    await page.locator("header").getByRole("link", { name: "Dashboard", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    const recordsQuickLink = quickLinks.getByRole("link", { name: /^Records/ });
    await expect(recordsQuickLink).toHaveAttribute("href", "/dashboard/records");
    await recordsQuickLink.click();
    await expect(page).toHaveURL(/\/dashboard\/records$/, { timeout: 15000 });
    await expect(page.getByRole("heading", { name: "Historical records" })).toBeVisible();

    await signOut(page);
  });
});

test.describe("AGAP Super Admin Dashboard - Live Account Requests & Review Integration", () => {
  test("reflects newly submitted account request as Pending and updates to Approved with activity log entry", async ({
    page,
  }) => {
    test.slow();

    const uniqueId = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const applicantName = `Admin Dash ${uniqueId}`;
    const applicantEmail = `admindash.${uniqueId}@cdrrmo.gov.ph`;

    // 1. Visitor submits a new account request via /register
    await page.goto("/register");
    await page.getByLabel("Full name").fill(applicantName);
    await page.getByLabel("Email address").fill(applicantEmail);
    await page.getByLabel("Requested role").selectOption("cdrrmo");
    await page.getByLabel("Employee ID").fill("CDRRMO-4321");
    await page.getByLabel("Password", { exact: true }).fill("ApplicantPass123!");
    await page.getByLabel("Confirm password").fill("ApplicantPass123!");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: /submit request/i }).click();
    await expect(page.getByRole("heading", { name: "Request received" })).toBeVisible({ timeout: 10000 });

    // 2. Super Admin opens dashboard and verifies pending highlight, Recent requests, and activity
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    const main = page.locator("main");
    const summarySection = main.getByRole("region", { name: "Portal at a glance" });
    await expect(summarySection).toBeVisible({ timeout: 15000 });
    await expect(summarySection.getByText("Waiting for your review")).toBeVisible();

    const pendingCountBefore = Number(
      (
        await summarySection
          .locator("dt", { hasText: "Pending account requests" })
          .locator("xpath=following-sibling::dd[1]")
          .textContent()
      )?.trim(),
    );
    expect(pendingCountBefore).toBeGreaterThanOrEqual(1);

    const recentRequestsSection = main.getByRole("region", { name: "Recent account requests" });
    const pendingRow = recentRequestsSection.locator("li").filter({ hasText: applicantName });
    await expect(pendingRow).toBeVisible();
    await expect(pendingRow).toContainText("CDRRMO Personnel");
    await expect(pendingRow.getByText("Pending", { exact: true })).toBeVisible();

    const recentActivitySection = main.getByRole("region", { name: "Recent system activity" });
    await expect(
      recentActivitySection.locator("li").filter({ hasText: applicantName }).filter({ hasText: "Requested an account" }),
    ).toBeVisible();

    // 3. Click 'View pending' link, approve the applicant, and return to dashboard
    await recentRequestsSection.getByRole("link", { name: "View pending" }).click();
    await expect(page).toHaveURL(/\/dashboard\/requests$/, { timeout: 15000 });
    await expect(page.getByRole("heading", { name: "Account requests" })).toBeVisible({ timeout: 15000 });

    const requestCard = main.locator("li").filter({ hasText: applicantName }).filter({ hasText: applicantEmail });
    await expect(requestCard).toBeVisible({ timeout: 15000 });
    await requestCard.getByRole("button", { name: `Approve request from ${applicantName}` }).click();
    await expect(requestCard).toBeHidden({ timeout: 15000 });

    await page.getByRole("link", { name: /back to dashboard/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15000 });
    await expect(main.getByRole("heading", { name: "Welcome, System Administrator" })).toBeVisible({ timeout: 15000 });

    // 4. Verify Recent requests updated to Approved and System Activity recorded the approval
    const updatedRow = main.getByRole("region", { name: "Recent account requests" }).locator("li").filter({ hasText: applicantName });
    await expect(updatedRow).toBeVisible({ timeout: 15000 });
    await expect(updatedRow.getByText("Approved", { exact: true })).toBeVisible();

    await expect(
      main
        .getByRole("region", { name: "Recent system activity" })
        .locator("li")
        .filter({ hasText: "System Administrator" })
        .filter({ hasText: `Approved an account · ${applicantName}` }),
    ).toBeVisible();

    const pendingCountAfter = Number(
      (
        await main
          .getByRole("region", { name: "Portal at a glance" })
          .locator("dt", { hasText: "Pending account requests" })
          .locator("xpath=following-sibling::dd[1]")
          .textContent()
      )?.trim(),
    );
    expect(pendingCountAfter).toBe(pendingCountBefore - 1);

    await signOut(page);
  });
});

test.describe("AGAP Super Admin Dashboard - Password Resets & Sign-in/Sign-out Activity", () => {
  test("tracks password reset requests and sign-in/sign-out events in summary and activity feed", async ({ page }) => {
    test.slow();

    const resetEmail = `qa.reset.${Date.now()}@cdrrmo.gov.ph`;

    // 1. Submit a password reset request via /forgot-password
    await page.goto("/forgot-password");
    await page.getByLabel("Email address").fill(resetEmail);
    await page.getByLabel("Employee ID").fill("CDRRMO-5566");
    await page.getByRole("button", { name: /request reset/i }).click();
    await expect(page.getByRole("heading", { name: "Request received" })).toBeVisible({ timeout: 10000 });

    // 2. Sign in and sign out as CDRRMO Officer to generate sign-in & sign-out events
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await signOut(page);

    // 3. Sign in as Super Admin and inspect summary + Recent system activity
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    const main = page.locator("main");
    const summarySection = main.getByRole("region", { name: "Portal at a glance" });
    await expect(summarySection).toBeVisible({ timeout: 15000 });

    const resetCountText = await summarySection
      .locator("dt", { hasText: "Password reset requests" })
      .locator("xpath=following-sibling::dd[1]")
      .textContent();
    expect(Number(resetCountText?.trim())).toBeGreaterThanOrEqual(1);

    const activitySection = main.getByRole("region", { name: "Recent system activity" });
    await expect(
      activitySection.locator("li").filter({ hasText: resetEmail }).filter({ hasText: "Requested a password reset" }),
    ).toBeVisible();
    await expect(
      activitySection.locator("li").filter({ hasText: "CDRRMO Officer" }).filter({ hasText: "Signed out" }).first(),
    ).toBeVisible();
    await expect(
      activitySection.locator("li").filter({ hasText: "CDRRMO Officer" }).filter({ hasText: "Signed in" }).first(),
    ).toBeVisible();

    await signOut(page);
  });
});
