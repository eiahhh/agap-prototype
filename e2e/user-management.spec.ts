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

test.describe("AGAP User Management - Header Navigation & Route Access (RBAC)", () => {
  test("allows Super Admin to navigate to User management via header nav", async ({ page }) => {
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");

    const usersLink = page.locator("header").getByRole("link", { name: "Users" });
    await expect(usersLink).toBeVisible();
    await usersLink.click();

    await expect(page).toHaveURL(/\/dashboard\/users$/, { timeout: 15000 });
    const main = page.locator("main");
    await expect(main.getByText("Role-based access", { exact: true })).toBeVisible();
    await expect(main.getByRole("heading", { name: "User management" })).toBeVisible();
    await expect(main.getByText("Create, edit, activate, or deactivate authorized accounts.")).toBeVisible();
    await expect(main.getByRole("button", { name: "Add user" })).toBeVisible();

    // Stat cards
    await expect(main.locator("dt", { hasText: "Total accounts" })).toBeVisible({ timeout: 15000 });
    await expect(main.locator("dt", { hasText: /^Active$/ })).toBeVisible();
    await expect(main.locator("dt", { hasText: "Pending approval" })).toBeVisible();
    await expect(main.locator("dt", { hasText: "Inactive" })).toBeVisible();

    await signOut(page);
  });

  test("redirects unauthenticated visitors to /login for /dashboard/users and edit route", async ({ page }) => {
    await page.goto("/dashboard/users");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "Sign in to AGAP" })).toBeVisible();

    await page.goto("/dashboard/users/u_cdrrmo/edit");
    await expect(page).toHaveURL(/\/login/);
  });

  test("redirects CDRRMO Officer and IT Staff to /unauthorized and hides Users nav link", async ({ page }) => {
    // 1. CDRRMO Officer
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await expect(page.locator("header").getByRole("link", { name: "Users" })).toBeHidden();
    await page.goto("/dashboard/users");
    await expect(page).toHaveURL(/\/unauthorized$/);
    await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();
    await page.goto("/dashboard/users/u_cdrrmo/edit");
    await expect(page).toHaveURL(/\/unauthorized$/);
    await signOut(page);

    // 2. IT Staff
    await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");
    await expect(page.locator("header").getByRole("link", { name: "Users" })).toBeHidden();
    await page.goto("/dashboard/users");
    await expect(page).toHaveURL(/\/unauthorized$/);
    await page.goto("/dashboard/users/u_cdrrmo/edit");
    await expect(page).toHaveURL(/\/unauthorized$/);
    await signOut(page);
  });
});

test.describe("AGAP User Management - Users Table, Search & Filters", () => {
  test("displays demo users, hides self-action button, and filters by search, role and status", async ({ page }) => {
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    await page.goto("/dashboard/users");

    const main = page.locator("main");
    const usersSection = main.locator("section[aria-label='Users']");
    await expect(usersSection).toBeVisible({ timeout: 15000 });

    const table = usersSection.getByRole("table");
    await expect(table).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "User" })).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "Role" })).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "Status" })).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "Last active" })).toBeVisible();

    // If pagination (>10 users) pushed System Administrator to Page 2, check Pages nav and filter to locate ownRow
    const paginationNav = usersSection.getByRole("navigation", { name: "Pages" });
    if (await paginationNav.isVisible()) {
      await expect(paginationNav.getByText(/^Showing 1–10 of \d+$/)).toBeVisible();
    }

    // 1. Search by Employee ID (CDRRMO-0004 -> IT Staff) and admin email -> verify ownRow "(you)" has no action button
    const searchInput = usersSection.getByLabel("Search users");
    await searchInput.fill("admin@cdrrmo.gov.ph");
    await searchInput.press("Enter");
    await expect(page).toHaveURL(/q=admin/);
    const ownRow = table.locator("tbody tr").filter({ hasText: "admin@cdrrmo.gov.ph" });
    await expect(ownRow).toBeVisible({ timeout: 15000 });
    await expect(ownRow).toContainText("(you)");
    await expect(ownRow.getByRole("button")).toHaveCount(0);

    await searchInput.fill("CDRRMO-0004");
    await searchInput.press("Enter");
    await expect(page).toHaveURL(/q=CDRRMO-0004/);
    await expect(table.locator("tbody tr")).toHaveCount(1, { timeout: 15000 });
    await expect(table.locator("tbody tr").first()).toContainText("it@cdrrmo.gov.ph");

    // 2. Empty search shows empty message & Clear filters
    await searchInput.fill("zzznonexistent_user_999");
    await searchInput.press("Enter");
    await expect(usersSection.getByText("No users match these filters.")).toBeVisible({ timeout: 15000 });
    const clearBtn = usersSection.getByRole("link", { name: "Clear filters" });
    await expect(clearBtn).toBeVisible();
    await clearBtn.click();
    await expect(page).toHaveURL(/\/dashboard\/users$/);
    await expect(table).toBeVisible({ timeout: 15000 });

    // 3. Filter by Role (cdrrmo) auto-submits on change — reload cleanly so uncontrolled <input defaultValue> doesn't carry q
    await page.goto("/dashboard/users");
    await expect(usersSection).toBeVisible({ timeout: 15000 });
    await usersSection.getByLabel("Filter by role").selectOption("cdrrmo");
    await expect(page).toHaveURL(/role=cdrrmo/);
    await expect(table.locator("tbody tr").filter({ hasText: "cdrrmo@cdrrmo.gov.ph" })).toBeVisible({ timeout: 15000 });
    await expect(table.locator("tbody tr").filter({ hasText: "admin@cdrrmo.gov.ph" })).toHaveCount(0);

    // 4. Filter by Status (active) combines with role
    await usersSection.getByLabel("Filter by status").selectOption("active");
    await expect(page).toHaveURL(/status=active/);
    await expect(table.locator("tbody tr").filter({ hasText: "cdrrmo@cdrrmo.gov.ph" })).toBeVisible({ timeout: 15000 });

    await signOut(page);
  });
});

test.describe("AGAP User Management - Add User Dialog, Approval, Deactivate & Reactivate Lifecycle", () => {
  test("validates Add user modal, invites user, blocks pending login, approves, deactivates and reactivates", async ({
    page,
  }) => {
    test.slow();

    const uniqueId = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const invitedName = `QA Invited ${uniqueId}`;
    const invitedEmail = `qa.invite.${uniqueId}@cdrrmo.gov.ph`;

    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    await page.goto("/dashboard/users");

    const main = page.locator("main");
    await expect(main.locator("section[aria-label='Users']")).toBeVisible({ timeout: 15000 });

    // 1. Open Add user modal and verify empty & duplicate validation
    await main.getByRole("button", { name: "Add user" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading", { name: "Add user" })).toBeVisible();

    await dialog.getByRole("button", { name: "Send invitation" }).click({ force: true });
    await expect(dialog.getByText("Enter the full name.")).toBeVisible();
    await expect(dialog.getByText("Enter an email address.")).toBeVisible();
    await expect(dialog.getByText("Select a role.")).toBeVisible();

    // Duplicate email error
    await dialog.getByLabel("Full name").fill(invitedName);
    await dialog.getByLabel("Email address").fill("cdrrmo@cdrrmo.gov.ph");
    await dialog.getByLabel("Role").selectOption("cdrrmo");
    await dialog.getByRole("button", { name: "Send invitation" }).click({ force: true });
    await expect(dialog.getByText("Another account already uses this email.")).toBeVisible();

    // 2. Submit valid invitation and capture one-time temporary password
    // Note: React 19 form reset clears uncontrolled <select defaultValue> on validation error, so re-select Role
    await dialog.getByLabel("Email address").fill(invitedEmail);
    await dialog.getByLabel("Role").selectOption("cdrrmo");
    await dialog.getByRole("button", { name: "Send invitation" }).click({ force: true });

    await expect(dialog.getByRole("heading", { name: "Invitation created" })).toBeVisible({ timeout: 10000 });
    const tempPassword = (await dialog.locator("p.font-mono").textContent())?.trim() ?? "";
    expect(tempPassword).toMatch(/^[A-Za-z0-9]{12}$/);

    await dialog.getByRole("button", { name: "Done" }).click({ force: true });
    await expect(dialog).toBeHidden();

    // Toast confirms invitation creation after modal closes
    const inviteToast = page.getByRole("status").filter({ hasText: `Invitation created for ${invitedEmail}.` });
    await expect(inviteToast).toBeVisible({ timeout: 10000 });
    await inviteToast.getByRole("button", { name: "Dismiss" }).click({ force: true });
    await expect(inviteToast).toHaveCount(0);

    // 3. Search for newly invited user so pagination never hides them
    await page.goto(`/dashboard/users?q=${encodeURIComponent(invitedEmail)}`);
    const row = main.locator("tbody tr").filter({ hasText: invitedEmail });
    await expect(row).toBeVisible({ timeout: 15000 });
    await expect(row).toContainText("Pending");
    await expect(row).toContainText("Never signed in");
    await expect(row.getByRole("button", { name: `Approve ${invitedName}` })).toBeVisible();

    // 4. Pending user cannot sign in before approval
    await signOut(page);
    await page.getByLabel("Email address").fill(invitedEmail);
    await page.getByLabel("Password", { exact: true }).fill(tempPassword);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Incorrect email or password.")).toBeVisible();

    // 5. Super Admin approves user -> status becomes Active
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    await page.goto(`/dashboard/users?q=${encodeURIComponent(invitedEmail)}`);
    await expect(row).toBeVisible({ timeout: 15000 });

    await row.getByRole("button", { name: `Approve ${invitedName}` }).click({ force: true });
    const approveToast = page.getByRole("status").filter({ hasText: `${invitedName} approved and activated.` });
    await expect(approveToast).toBeVisible({ timeout: 10000 });
    await approveToast.getByRole("button", { name: "Dismiss" }).click({ force: true });
    await expect(row).toContainText("Active");

    // 6. Test Deactivate modal Cancel + Confirm -> Inactive blocks login
    await row.getByRole("button", { name: `Deactivate ${invitedName}` }).click({ force: true });
    const confirmDialog = page.getByRole("dialog");
    await expect(confirmDialog).toBeVisible();
    await expect(confirmDialog.getByRole("heading", { name: `Deactivate ${invitedName}?` })).toBeVisible();
    await confirmDialog.getByRole("button", { name: "Cancel" }).click({ force: true });
    await expect(confirmDialog).toBeHidden();
    await expect(row).toContainText("Active");

    await row.getByRole("button", { name: `Deactivate ${invitedName}` }).click({ force: true });
    await expect(confirmDialog).toBeVisible();
    await confirmDialog.getByRole("button", { name: "Deactivate" }).click({ force: true });
    await expect(confirmDialog).toBeHidden({ timeout: 10000 });

    const deactivateToast = page.getByRole("status").filter({ hasText: `${invitedName} deactivated.` });
    await expect(deactivateToast).toBeVisible({ timeout: 10000 });
    await deactivateToast.getByRole("button", { name: "Dismiss" }).click({ force: true });
    await expect(row).toContainText("Inactive");

    // Deactivated user cannot sign in
    await signOut(page);
    await page.getByLabel("Email address").fill(invitedEmail);
    await page.getByLabel("Password", { exact: true }).fill(tempPassword);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Incorrect email or password.")).toBeVisible();

    // 7. Reactivate user -> status returns to Active
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    await page.goto(`/dashboard/users?q=${encodeURIComponent(invitedEmail)}`);
    await expect(row).toBeVisible({ timeout: 15000 });

    await row.getByRole("button", { name: `Activate ${invitedName}` }).click({ force: true });
    await expect(page.getByRole("status").filter({ hasText: `${invitedName} activated.` })).toBeVisible({ timeout: 10000 });
    await expect(row).toContainText("Active");
    await signOut(page);
  });
});

test.describe("AGAP User Management - Edit User Details, Guards & Password Reset", () => {
  test("validates self-edit guards, edits user details and resets password", async ({
    page,
  }) => {
    test.slow();

    const uniqueId = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const userName = `QA Edit ${uniqueId}`;
    const updatedName = `QA Updated ${uniqueId}`;
    const userEmail = `qa.edit.${uniqueId}@cdrrmo.gov.ph`;

    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");

    // 1. Self-account edit page guards (u_admin)
    await page.goto("/dashboard/users/u_admin/edit");
    const main = page.locator("main");
    await expect(main.getByRole("heading", { name: /System Administrator/ })).toBeVisible({ timeout: 15000 });
    await expect(main.getByText("(you)")).toBeVisible();
    await expect(main.getByText("You can't deactivate your own account.")).toBeVisible();
    await expect(main.getByRole("button", { name: /^Deactivate/ })).toHaveCount(0);

    // Changing own role is rejected
    const selfForm = main.getByRole("form", { name: "Account details" });
    await selfForm.getByLabel("Role").selectOption("cdrrmo");
    await selfForm.getByRole("button", { name: "Save changes" }).click();
    await expect(main.getByText("You can't deactivate your own account or change your own role.")).toBeVisible({
      timeout: 10000,
    });

    // Unknown user shows Account not found
    await page.goto("/dashboard/users/u_does_not_exist/edit");
    await expect(main.getByRole("heading", { name: "Account not found" })).toBeVisible({ timeout: 15000 });
    await main.getByRole("link", { name: "Back to user management" }).click();
    await expect(page).toHaveURL(/\/dashboard\/users$/);

    // 2. Invite and approve a test user, then open their Edit page
    await main.getByRole("button", { name: "Add user" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Full name").fill(userName);
    await dialog.getByLabel("Email address").fill(userEmail);
    await dialog.getByLabel("Role").selectOption("cdrrmo");
    await dialog.getByRole("button", { name: "Send invitation" }).click({ force: true });
    await expect(dialog.getByRole("heading", { name: "Invitation created" })).toBeVisible({ timeout: 10000 });
    await dialog.getByRole("button", { name: "Done" }).click({ force: true });
    await expect(dialog).toBeHidden();

    await page.goto(`/dashboard/users?q=${encodeURIComponent(userEmail)}`);
    const userRow = main.locator("tbody tr").filter({ hasText: userEmail });
    await expect(userRow).toBeVisible({ timeout: 15000 });
    await userRow.getByRole("button", { name: `Approve ${userName}` }).click({ force: true });
    await expect(userRow).toContainText("Active", { timeout: 10000 });

    // Click user's name link to open /dashboard/users/[id]/edit
    await userRow.getByRole("link", { name: userName }).click({ force: true });
    await expect(page).toHaveURL(/\/dashboard\/users\/[^/]+\/edit$/, { timeout: 15000 });
    await expect(main.getByRole("heading", { name: userName })).toBeVisible({ timeout: 15000 });

    // 3. Field validation on Edit form (Employee ID format & duplicate email)
    const editForm = main.getByRole("form", { name: "Account details" });
    await editForm.getByLabel("Employee ID (optional)").fill("BAD-ID");
    await editForm.getByLabel("Email address").fill("it@cdrrmo.gov.ph");
    await editForm.getByRole("button", { name: "Save changes" }).click();
    await expect(editForm.getByText("Use the format CDRRMO-0000.")).toBeVisible();

    await editForm.getByLabel("Employee ID (optional)").fill("CDRRMO-8899");
    await editForm.getByRole("button", { name: "Save changes" }).click();
    await expect(editForm.getByText("Another account already uses this email.")).toBeVisible();

    // 4. Valid update: change name, role (it_staff), email back, and Employee ID
    await editForm.getByLabel("Full name").fill(updatedName);
    await editForm.getByLabel("Email address").fill(userEmail);
    await editForm.getByLabel("Role").selectOption("it_staff");
    await editForm.getByRole("button", { name: "Save changes" }).click();

    await expect(main.getByRole("status").filter({ hasText: "Changes saved." })).toBeVisible({ timeout: 10000 });
    await expect(main.getByRole("heading", { name: updatedName })).toBeVisible();

    // 5. Reset password with Cancel then Confirm reset
    await main.getByRole("button", { name: `Reset password for ${updatedName}` }).click();
    await expect(main.getByRole("button", { name: "Confirm reset" })).toBeVisible();
    await main.getByRole("button", { name: "Cancel" }).click();
    await expect(main.getByRole("button", { name: "Confirm reset" })).toHaveCount(0);

    await main.getByRole("button", { name: `Reset password for ${updatedName}` }).click();
    await main.getByRole("button", { name: "Confirm reset" }).click();

    const resetStatus = main
      .locator("section[aria-labelledby='security-heading']")
      .getByRole("status");
    await expect(resetStatus).toBeVisible({ timeout: 10000 });
    await expect(resetStatus).toContainText(`New temporary password for ${updatedName}`);
    const newPassword = (await resetStatus.locator("p.font-mono").textContent())?.trim() ?? "";
    expect(newPassword).toMatch(/^[A-Za-z0-9]{12}$/);

    await signOut(page);
  });
});

test.describe("AGAP User Management - Invited User Session & Proxy Sync (Known Defect)", () => {
  test("allows newly invited and approved user to sign in and remain authenticated on /dashboard", async ({ page }) => {
    test.fail(
      true,
      "Defect: proxy.ts reads an isolated module-scoped copy of demo_users without newly invited accounts, so /dashboard redirects newly approved users back to /login.",
    );

    const uniqueId = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const userName = `QA Login Sync ${uniqueId}`;
    const userEmail = `qa.sync.${uniqueId}@cdrrmo.gov.ph`;

    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    await page.goto("/dashboard/users");

    const main = page.locator("main");
    await expect(main.getByRole("button", { name: "Add user" })).toBeVisible({ timeout: 15000 });
    await main.getByRole("button", { name: "Add user" }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Full name").fill(userName);
    await dialog.getByLabel("Email address").fill(userEmail);
    await dialog.getByLabel("Role").selectOption("cdrrmo");
    await dialog.getByRole("button", { name: "Send invitation" }).click({ force: true });
    await expect(dialog.getByRole("heading", { name: "Invitation created" })).toBeVisible({ timeout: 10000 });
    const tempPassword = (await dialog.locator("p.font-mono").textContent())?.trim() ?? "";
    await dialog.getByRole("button", { name: "Done" }).click({ force: true });

    await page.goto(`/dashboard/users?q=${encodeURIComponent(userEmail)}`);
    const row = main.locator("tbody tr").filter({ hasText: userEmail });
    await expect(row).toBeVisible({ timeout: 15000 });
    await row.getByRole("button", { name: `Approve ${userName}` }).click({ force: true });
    await expect(row).toContainText("Active", { timeout: 10000 });
    await signOut(page);

    await loginAs(page, userEmail, tempPassword);
    await expect(page.locator("main").getByRole("heading", { name: `Welcome, ${userName}` })).toBeVisible({
      timeout: 5000,
    });
  });
});
