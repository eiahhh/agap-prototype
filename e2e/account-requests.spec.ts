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

test.describe("AGAP Account Requests - Role-Based Access Control", () => {
  test("unauthenticated visitor navigating to /dashboard/requests is redirected to /login", async ({ page }) => {
    await page.goto("/dashboard/requests");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("non-super-admin user (CDRRMO) is redirected from /dashboard/requests to /unauthorized", async ({ page }) => {
    // Sign in as CDRRMO Personnel
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");

    // Attempt direct access to account requests page
    await page.goto("/dashboard/requests");
    await expect(page).toHaveURL(/\/unauthorized$/);

    // Verify 'Review account requests' link is NOT visible for CDRRMO personnel
    await page.goto("/dashboard");
    const reviewLink = page.getByRole("link", { name: /review account requests/i });
    await expect(reviewLink).toBeHidden();

    await signOut(page);
  });

  test("non-super-admin user (IT Staff) is redirected from /dashboard/requests to /unauthorized", async ({ page }) => {
    // Sign in as IT Staff
    await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");

    // Attempt direct access to account requests page
    await page.goto("/dashboard/requests");
    await expect(page).toHaveURL(/\/unauthorized$/);

    // Verify 'Review account requests' link is NOT visible for IT Staff
    await page.goto("/dashboard");
    const reviewLink = page.getByRole("link", { name: /review account requests/i });
    await expect(reviewLink).toBeHidden();

    await signOut(page);
  });

  test("super admin sees 'Review account requests' link and can access /dashboard/requests", async ({ page }) => {
    // Sign in as Super Admin
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");

    // Verify link exists and click it
    const reviewLink = page.getByRole("link", { name: /review account requests/i });
    await expect(reviewLink).toBeVisible();
    await reviewLink.click();

    await expect(page).toHaveURL(/\/dashboard\/requests$/);
    await expect(page.getByRole("heading", { name: "Account requests" })).toBeVisible();

    await signOut(page);
  });
});

test.describe("AGAP Account Requests - Page UI & Navigation", () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    await page.goto("/dashboard/requests");
  });

  test.afterEach(async ({ page }) => {
    await signOut(page);
  });

  test("displays page header, description, and 'Back to dashboard' link", async ({ page }) => {
    await expect(page.getByText("Super Admin", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Account requests" })).toBeVisible();
    await expect(
      page.getByText("Review requests from the register page. Oldest requests are shown first.")
    ).toBeVisible();

    const backLink = page.getByRole("link", { name: /back to dashboard/i });
    await expect(backLink).toBeVisible();
    await backLink.click();
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});

test.describe("AGAP Account Requests - Review Approval & Rejection Flows", () => {
  test("submits an account request via /register and Super Admin approves it", async ({ page }) => {
    const id = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const testEmail = `applicant.approve.${id}@cdrrmo.gov.ph`;
    const applicantName = `Approve Test ${id}`;

    // 1. Visitor registers an account
    await page.goto("/register");
    await page.getByLabel("Full name").fill(applicantName);
    await page.getByLabel("Email address").fill(testEmail);
    await page.getByLabel("Requested role").selectOption("cdrrmo");
    await page.getByLabel("Employee ID").fill("CDRRMO-7788");
    await page.getByLabel("Password", { exact: true }).fill("ApplicantPass123!");
    await page.getByLabel("Confirm password").fill("ApplicantPass123!");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: /submit request/i }).click();

    await expect(page.getByRole("heading", { name: "Request received" })).toBeVisible();

    // 2. Super Admin logs in to review
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    await page.goto("/dashboard/requests");

    // 3. Locate the applicant card
    const card = page.locator("li").filter({ hasText: applicantName });
    await expect(card).toBeVisible();
    await expect(card).toContainText(testEmail);
    await expect(card).toContainText("CDRRMO Personnel");
    await expect(card).toContainText("CDRRMO-7788");

    // 4. Click Approve
    const approveBtn = card.getByRole("button", { name: `Approve request from ${applicantName}` });
    await expect(approveBtn).toBeVisible();
    await approveBtn.click();

    // 5. Card should disappear from pending list
    await expect(card).toBeHidden();

    await signOut(page);
  });

  test("submits an account request via /register and Super Admin rejects it", async ({ page }) => {
    const id = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const testEmail = `applicant.reject.${id}@cdrrmo.gov.ph`;
    const applicantName = `Reject Test ${id}`;

    // 1. Visitor registers an account
    await page.goto("/register");
    await page.getByLabel("Full name").fill(applicantName);
    await page.getByLabel("Email address").fill(testEmail);
    await page.getByLabel("Requested role").selectOption("it_staff");
    await page.getByLabel("Employee ID").fill("CDRRMO-9900");
    await page.getByLabel("Password", { exact: true }).fill("ApplicantPass123!");
    await page.getByLabel("Confirm password").fill("ApplicantPass123!");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: /submit request/i }).click();

    await expect(page.getByRole("heading", { name: "Request received" })).toBeVisible();

    // 2. Super Admin logs in to review
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    await page.goto("/dashboard/requests");

    // 3. Locate the applicant card
    const card = page.locator("li").filter({ hasText: applicantName });
    await expect(card).toBeVisible();
    await expect(card).toContainText(testEmail);
    await expect(card).toContainText("IT Staff");
    await expect(card).toContainText("CDRRMO-9900");

    // 4. Click Reject
    const rejectBtn = card.getByRole("button", { name: `Reject request from ${applicantName}` });
    await expect(rejectBtn).toBeVisible();
    await rejectBtn.click();

    // 5. Card should disappear from pending list
    await expect(card).toBeHidden();

    await signOut(page);
  });
});
