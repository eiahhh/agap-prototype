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

test.describe("AGAP Roles & Permissions - Header Navigation & Route Access (RBAC)", () => {
  test("allows Super Admin to navigate to Roles & permissions via header nav and quick link", async ({ page }) => {
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");

    const rolesLink = page.locator("header").getByRole("link", { name: "Roles" });
    await expect(rolesLink).toBeVisible();
    await rolesLink.click();

    await expect(page).toHaveURL(/\/dashboard\/roles$/, { timeout: 15000 });
    const main = page.locator("main");
    await expect(main.getByText("Access control", { exact: true })).toBeVisible({ timeout: 15000 });
    await expect(main.getByRole("heading", { name: "Roles & permissions" })).toBeVisible();
    await expect(main.getByText("Define what each role can see and do. Changes apply after you save.")).toBeVisible();

    await signOut(page);
  });

  test("redirects unauthenticated visitors to /login for /dashboard/roles", async ({ page }) => {
    await page.goto("/dashboard/roles");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "Sign in to AGAP" })).toBeVisible();
  });

  test("redirects CDRRMO Officer and IT Staff to /unauthorized and hides Roles nav link", async ({ page }) => {
    // 1. CDRRMO Officer
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await expect(page.locator("header").getByRole("link", { name: "Roles" })).toBeHidden();
    await page.goto("/dashboard/roles");
    await expect(page).toHaveURL(/\/unauthorized$/);
    await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();
    await signOut(page);

    // 2. IT Staff
    await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");
    await expect(page.locator("header").getByRole("link", { name: "Roles" })).toBeHidden();
    await page.goto("/dashboard/roles");
    await expect(page).toHaveURL(/\/unauthorized$/);
    await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();
    await signOut(page);
  });
});

test.describe("AGAP Roles & Permissions - Summary Cards, Matrix & Locked Switches", () => {
  test("displays 3 role summary cards, 3 permission groups, 30 switches, and locks Super Admin access controls", async ({
    page,
  }) => {
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    await page.goto("/dashboard/roles");

    const main = page.locator("main");
    const rolesList = main.getByRole("list", { name: "Roles" });
    await expect(rolesList).toBeVisible({ timeout: 15000 });

    // Role cards & permission counts
    const cdrrmoCard = rolesList.locator("li").filter({ hasText: "CDRRMO Personnel" });
    await expect(cdrrmoCard).toContainText(/\d+ users?/);
    await expect(cdrrmoCard).toContainText("5 of 10 permissions");
    await expect(cdrrmoCard.getByRole("meter", { name: "CDRRMO Personnel permissions" })).toHaveAttribute("aria-valuenow", "5");

    const adminCard = rolesList.locator("li").filter({ hasText: "Super Administrator" });
    await expect(adminCard).toContainText(/\d+ users?/);
    await expect(adminCard).toContainText("6 of 10 permissions");
    await expect(adminCard.getByRole("meter", { name: "Super Administrator permissions" })).toHaveAttribute("aria-valuenow", "6");

    const itCard = rolesList.locator("li").filter({ hasText: "IT Staff" });
    await expect(itCard).toContainText(/\d+ users?/);
    await expect(itCard).toContainText("4 of 10 permissions");
    await expect(itCard.getByRole("meter", { name: "IT Staff permissions" })).toHaveAttribute("aria-valuenow", "4");

    // Matrix groups & 30 switches
    const matrix = main.locator("section[aria-label='Permission matrix']");
    await expect(matrix).toBeVisible();
    await expect(matrix.getByText("Announcements", { exact: true })).toBeVisible();
    await expect(matrix.getByText("Monitoring", { exact: true })).toBeVisible();
    await expect(matrix.getByText("Administration", { exact: true })).toBeVisible();
    await expect(matrix.getByRole("switch")).toHaveCount(30);

    // Locked Super Admin switches
    const manageUsersAdmin = matrix.getByRole("switch", { name: "Manage user accounts for Super Administrator" });
    await expect(manageUsersAdmin).toBeDisabled();
    await expect(manageUsersAdmin).toHaveAttribute("aria-checked", "true");

    const manageRolesAdmin = matrix.getByRole("switch", { name: "Manage roles and permissions for Super Administrator" });
    await expect(manageRolesAdmin).toBeDisabled();
    await expect(manageRolesAdmin).toHaveAttribute("aria-checked", "true");

    await expect(
      matrix.getByText("User and role management stays locked on for Super Administrators, so someone can always manage access."),
    ).toBeVisible();

    await signOut(page);
  });
});

test.describe("AGAP Roles & Permissions - Draft Editing, Discard, Save & Activity Log", () => {
  test("updates draft meters, discards changes, saves changes with toast, persists across reload and logs activity", async ({
    page,
  }) => {
    test.slow();

    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    await page.goto("/dashboard/roles");

    const main = page.locator("main");
    const discardBtn = main.getByRole("button", { name: "Discard" });
    const saveBtn = main.getByRole("button", { name: "Save changes" });
    await expect(discardBtn).toBeDisabled({ timeout: 15000 });
    await expect(saveBtn).toBeDisabled();

    const itCard = main.getByRole("list", { name: "Roles" }).locator("li").filter({ hasText: "IT Staff" });
    const exportItSwitch = main.getByRole("switch", { name: "Export historical records for IT Staff" });
    await expect(exportItSwitch).toHaveAttribute("aria-checked", "false");

    // 1. Toggle switch -> updates draft count & enables Discard/Save
    await exportItSwitch.click({ force: true });
    await expect(exportItSwitch).toHaveAttribute("aria-checked", "true");
    await expect(itCard).toContainText("5 of 10 permissions");
    await expect(itCard.getByRole("meter", { name: "IT Staff permissions" })).toHaveAttribute("aria-valuenow", "5");
    await expect(discardBtn).toBeEnabled();
    await expect(saveBtn).toBeEnabled();

    // 2. Click Discard -> reverts draft cleanly
    await discardBtn.click();
    await expect(exportItSwitch).toHaveAttribute("aria-checked", "false");
    await expect(itCard).toContainText("4 of 10 permissions");
    await expect(discardBtn).toBeDisabled();
    await expect(saveBtn).toBeDisabled();

    // 3. Toggle ON and Save changes -> Toast confirmation & persistence after reload
    await exportItSwitch.click({ force: true });
    await saveBtn.click();

    const toast = page.getByRole("status").filter({ hasText: "Permissions saved. They apply right away." });
    await expect(toast).toBeVisible({ timeout: 10000 });
    await toast.getByRole("button", { name: "Dismiss" }).click({ force: true });
    await expect(toast).toHaveCount(0);
    await expect(saveBtn).toBeDisabled();

    await page.reload();
    await expect(main.getByRole("switch", { name: "Export historical records for IT Staff" })).toHaveAttribute(
      "aria-checked",
      "true",
      { timeout: 15000 },
    );
    await expect(main.getByRole("list", { name: "Roles" }).locator("li").filter({ hasText: "IT Staff" })).toContainText(
      "5 of 10 permissions",
    );

    // 4. Verify Recent system activity on /dashboard records permission change
    await page.goto("/dashboard");
    const activitySection = main.getByRole("region", { name: "Recent system activity" });
    await expect(activitySection).toBeVisible({ timeout: 15000 });
    await expect(
      activitySection.locator("li").filter({ hasText: "System Administrator" }).filter({ hasText: "Updated role permissions" }).first(),
    ).toBeVisible();

    // 5. Restore default matrix cleanly (turn Export historical records for IT Staff back OFF)
    await page.goto("/dashboard/roles");
    const restoreSwitch = main.getByRole("switch", { name: "Export historical records for IT Staff" });
    await expect(restoreSwitch).toHaveAttribute("aria-checked", "true", { timeout: 15000 });
    await restoreSwitch.click({ force: true });
    await main.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Permissions saved. They apply right away." })).toBeVisible({
      timeout: 10000,
    });

    await signOut(page);
  });
});

test.describe("AGAP Roles & Permissions - Live Header Nav & Proxy Sync", () => {
  test("updates header nav dynamically when IT Staff is granted Export historical records", async ({ page }) => {
    test.slow();

    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    await page.goto("/dashboard/roles");

    const main = page.locator("main");
    const exportItSwitch = main.getByRole("switch", { name: "Export historical records for IT Staff" });
    await expect(exportItSwitch).toHaveAttribute("aria-checked", "false", { timeout: 15000 });
    await exportItSwitch.click({ force: true });
    await main.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Permissions saved. They apply right away." })).toBeVisible({
      timeout: 10000,
    });
    await signOut(page);

    try {
      // IT Staff signs in -> header nav in layout reads updated permission matrix
      await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");
      const recordsLink = page.locator("header").getByRole("link", { name: "Records" });
      await expect(recordsLink).toBeVisible({ timeout: 15000 });
      await signOut(page);
    } finally {
      await page.context().clearCookies();
      await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
      await page.goto("/dashboard/roles");
      const restoreSwitch = page.locator("main").getByRole("switch", { name: "Export historical records for IT Staff" });
      await expect(restoreSwitch).toBeVisible({ timeout: 15000 });
      if ((await restoreSwitch.getAttribute("aria-checked")) === "true") {
        await restoreSwitch.click({ force: true });
        await page.locator("main").getByRole("button", { name: "Save changes" }).click();
        await expect(
          page.getByRole("status").filter({ hasText: "Permissions saved. They apply right away." }),
        ).toBeVisible({ timeout: 10000 });
      }
      await signOut(page);
    }
  });

  test("allows IT Staff through proxy.ts to /dashboard/records after Export historical records is granted (Known Defect)", async ({
    page,
  }) => {
    test.fail(
      true,
      "Defect: proxy.ts reads an isolated module-scoped copy of saved permissions in lib/auth/permissions.ts, so granted routes still redirect to /unauthorized.",
    );
    test.slow();

    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    await page.goto("/dashboard/roles");

    const main = page.locator("main");
    const exportItSwitch = main.getByRole("switch", { name: "Export historical records for IT Staff" });
    await expect(exportItSwitch).toHaveAttribute("aria-checked", "false", { timeout: 15000 });
    await exportItSwitch.click({ force: true });
    await main.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Permissions saved. They apply right away." })).toBeVisible({
      timeout: 10000,
    });
    await signOut(page);

    try {
      await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");
      const recordsLink = page.locator("header").getByRole("link", { name: "Records" });
      await expect(recordsLink).toBeVisible({ timeout: 15000 });

      await recordsLink.click();
      await expect(page).toHaveURL(/\/dashboard\/records$/, { timeout: 5000 });
      await signOut(page);
    } finally {
      await page.context().clearCookies();
      await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
      await page.goto("/dashboard/roles");
      const restoreSwitch = page.locator("main").getByRole("switch", { name: "Export historical records for IT Staff" });
      await expect(restoreSwitch).toBeVisible({ timeout: 15000 });
      if ((await restoreSwitch.getAttribute("aria-checked")) === "true") {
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
