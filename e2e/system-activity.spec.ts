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

test.describe("AGAP System Activity - Header Navigation & Route Access (RBAC)", () => {
  test("allows Super Admin and IT Staff to access System activity via header nav", async ({ page }) => {
    // 1. Super Admin
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");

    const activityLink = page.locator("header").getByRole("link", { name: "Activity", exact: true });
    await expect(activityLink).toBeVisible();
    await activityLink.click();

    await expect(page).toHaveURL(/\/dashboard\/activity$/, { timeout: 15000 });
    const main = page.locator("main");
    await expect(main.getByText("Audit trail", { exact: true })).toBeVisible({ timeout: 15000 });
    await expect(main.getByRole("heading", { name: "System activity" })).toBeVisible();
    await expect(main.getByText("Chronological record of who did what across AGAP.")).toBeVisible();
    await expect(main.getByText("Live · demonstration data")).toBeVisible();

    // Summary stat cards
    await expect(main.locator("dt", { hasText: "Events today" })).toBeVisible({ timeout: 15000 });
    await expect(main.locator("dt", { hasText: "Account changes" })).toBeVisible();
    await expect(main.locator("dt", { hasText: "Role changes" })).toBeVisible();
    await expect(main.locator("dt", { hasText: "Failed sign-ins" })).toBeVisible();

    await signOut(page);

    // 2. IT Staff (holds system.logs under default permissions)
    await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");
    const itActivityLink = page.locator("header").getByRole("link", { name: "Activity", exact: true });
    await expect(itActivityLink).toBeVisible();
    await itActivityLink.click();

    await expect(page).toHaveURL(/\/dashboard\/activity$/, { timeout: 15000 });
    await expect(page.locator("main").getByRole("heading", { name: "System activity" })).toBeVisible({ timeout: 15000 });

    await signOut(page);
  });

  test("redirects unauthenticated visitors to /login for /dashboard/activity and detail route", async ({ page }) => {
    await page.goto("/dashboard/activity");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "Sign in to AGAP" })).toBeVisible();

    await page.goto("/dashboard/activity/1");
    await expect(page).toHaveURL(/\/login/);
  });

  test("redirects CDRRMO Officer to /unauthorized and hides Activity nav link", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");

    await expect(page.locator("header").getByRole("link", { name: "Activity", exact: true })).toBeHidden();

    await page.goto("/dashboard/activity");
    await expect(page).toHaveURL(/\/unauthorized$/);
    await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();

    await page.goto("/dashboard/activity/1");
    await expect(page).toHaveURL(/\/unauthorized$/);

    await signOut(page);
  });
});

test.describe("AGAP System Activity - Event Logging, Category Chips, Filters & Pagination", () => {
  test("logs real actions across categories and filters by category, user, date, and search", async ({ page }) => {
    test.slow();

    const failedEmail = `qa.fail.${Date.now()}@cdrrmo.gov.ph`;
    const advisoryTitle = `QA Activity Record ${Date.now()}`;

    // 1. Trigger failed sign-in (sign_ins category)
    await page.goto("/login");
    await page.getByLabel("Email address").fill(failedEmail);
    await page.getByLabel("Password", { exact: true }).fill("WrongPass123!");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Incorrect email or password.")).toBeVisible({ timeout: 10000 });

    // 2. Create & approve an advisory via CDRRMO flows so Records category has a live Server Action event
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await page.goto("/dashboard/advisories/new?return_to=/dashboard/announcements");
    await page.getByLabel("Title").fill(advisoryTitle);
    await page.getByLabel("Coverage").fill("Salawag, Dasmarinas");
    await page.getByLabel("Message").fill("QA verification advisory to test Records category logging in System activity.");
    const saveAdvisoryBtn = page.getByRole("button", { name: "Save advisory" });
    await saveAdvisoryBtn.scrollIntoViewIfNeeded();
    await saveAdvisoryBtn.click({ force: true });
    await expect(page).toHaveURL(/\/dashboard\/announcements$/);
    await page.getByRole("button", { name: `Submit ${advisoryTitle} for review` }).click();
    await expect(page.getByText("Waiting for approval").first()).toBeVisible({ timeout: 10000 });
    await signOut(page);

    await loginAs(page, "head@cdrrmo.gov.ph", "Head@2026");
    await page.goto("/dashboard/reviews");
    const reviewCard = page.locator("li").filter({ hasText: advisoryTitle });
    await expect(reviewCard).toBeVisible({ timeout: 15000 });
    const approveBtn = reviewCard.getByRole("button", { name: `Approve ${advisoryTitle}` });
    await approveBtn.scrollIntoViewIfNeeded();
    await approveBtn.click({ force: true });
    await expect(reviewCard).toHaveCount(0, { timeout: 10000 });
    await signOut(page);

    // 3. Sign in as Super Admin (sign_ins) and save role change (roles)
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");

    await page.goto("/dashboard/roles");
    const exportItSwitch = page.locator("main").getByRole("switch", { name: "Export historical records for IT Staff" });
    await expect(exportItSwitch).toBeVisible({ timeout: 15000 });
    const wasChecked = (await exportItSwitch.getAttribute("aria-checked")) === "true";
    await exportItSwitch.click({ force: true });
    await page.locator("main").getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Permissions saved. They apply right away." })).toBeVisible({
      timeout: 10000,
    });

    try {
      // 4. Open System activity and verify stat cards & day grouping
      await page.goto("/dashboard/activity");
      const main = page.locator("main");
      const activitySection = main.locator("section[aria-label='Activity']");
      await expect(activitySection).toBeVisible({ timeout: 15000 });

      const failedCount = Number(
        (await main.locator("dt", { hasText: "Failed sign-ins" }).locator("xpath=following-sibling::dd[1]").textContent())?.trim(),
      );
      expect(failedCount).toBeGreaterThanOrEqual(1);

      const roleChangesCount = Number(
        (await main.locator("dt", { hasText: "Role changes" }).locator("xpath=following-sibling::dd[1]").textContent())?.trim(),
      );
      expect(roleChangesCount).toBeGreaterThanOrEqual(1);

      await expect(activitySection.getByRole("heading", { name: "Today" })).toBeVisible();

      // 4. Test Category chips (Sign-ins -> Roles -> Records -> All)
      const catNav = activitySection.getByRole("navigation", { name: "Filter by category" });
      await expect(catNav.getByRole("link", { name: "All" })).toHaveAttribute("aria-current", "page");

      await catNav.getByRole("link", { name: "Sign-ins" }).click();
      await expect(page).toHaveURL(/category=sign_ins/, { timeout: 15000 });
      await expect(catNav.getByRole("link", { name: "Sign-ins" })).toHaveAttribute("aria-current", "page");
      await expect(activitySection.getByRole("link", { name: /Failed sign-in attempt/ }).first()).toBeVisible({ timeout: 15000 });

      await catNav.getByRole("link", { name: "Roles" }).click();
      await expect(page).toHaveURL(/category=roles/, { timeout: 15000 });
      await expect(activitySection.getByRole("link", { name: /IT Staff permissions updated/ }).first()).toBeVisible({
        timeout: 15000,
      });

      await catNav.getByRole("link", { name: "Records" }).click();
      await expect(page).toHaveURL(/category=records/, { timeout: 15000 });
      await expect(activitySection.getByRole("link", { name: new RegExp(`“${advisoryTitle}” approved`) }).first()).toBeVisible({
        timeout: 15000,
      });

      await catNav.getByRole("link", { name: "All" }).click();
      await expect(page).toHaveURL(/\/dashboard\/activity$/, { timeout: 15000 });

      // 5. Test Pagination when >20 events exist
      const paginationNav = activitySection.getByRole("navigation", { name: "Pages" });
      if (await paginationNav.isVisible()) {
        await expect(paginationNav.getByText(/^Showing 1–20 of \d+$/)).toBeVisible();
        await paginationNav.getByRole("link", { name: "Next" }).click();
        await expect(page).toHaveURL(/page=2/, { timeout: 15000 });
        await paginationNav.getByRole("link", { name: "Previous" }).click();
        await expect(page).toHaveURL(/\/dashboard\/activity$/, { timeout: 15000 });
      }

      // 6. Filter by User dropdown & Date input
      const filterForm = activitySection.getByRole("search", { name: "Filter activity" });
      await filterForm.getByLabel("Filter by user").selectOption("System Administrator");
      await expect(page).toHaveURL(/actor=System/, { timeout: 15000 });
      await expect(activitySection.getByRole("link", { name: /System Administrator signed in/ }).first()).toBeVisible({
        timeout: 15000,
      });

      const todayManila = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(Date.now());
      await filterForm.getByLabel("Filter by date").fill(todayManila);
      await expect(page).toHaveURL(new RegExp(`date=${todayManila}`), { timeout: 15000 });

      // 7. Search by failed email & empty state + Clear filters
      await page.goto("/dashboard/activity");
      await expect(filterForm).toBeVisible({ timeout: 15000 });
      const searchBox = filterForm.getByLabel("Search activity");
      await searchBox.fill(failedEmail);
      await searchBox.press("Enter");
      await expect(page).toHaveURL(new RegExp(`q=${encodeURIComponent(failedEmail)}`), { timeout: 15000 });
      await expect(activitySection.getByRole("link", { name: /Failed sign-in attempt/ }).first()).toBeVisible({ timeout: 15000 });

      await page.goto("/dashboard/activity");
      await expect(filterForm).toBeVisible({ timeout: 15000 });
      await searchBox.fill("zzznonexistent_activity_999");
      await searchBox.press("Enter");
      await expect(activitySection.getByText("No activity matches these filters.")).toBeVisible({ timeout: 15000 });
      await activitySection.getByRole("link", { name: "Clear filters" }).click();
      await expect(page).toHaveURL(/\/dashboard\/activity$/, { timeout: 15000 });
    } finally {
      // Restore default role permissions cleanly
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

test.describe("AGAP System Activity - Detail View, Permission-Aware Links & Not Found", () => {
  test("displays event details with actor link for Super Admin, plain actor text for IT Staff, and handles unknown ID", async ({
    page,
  }) => {
    test.slow();

    const unknownEmail = `qa.noacct.${Date.now()}@cdrrmo.gov.ph`;

    // Trigger a failed sign-in ("No account" actor) then log in as Super Admin
    await page.goto("/login");
    await page.getByLabel("Email address").fill(unknownEmail);
    await page.getByLabel("Password", { exact: true }).fill("WrongPass!");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Incorrect email or password.")).toBeVisible({ timeout: 10000 });

    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    await page.goto("/dashboard/activity");

    const main = page.locator("main");
    await expect(main.locator("section[aria-label='Activity']")).toBeVisible({ timeout: 15000 });

    // 1. Open "System Administrator signed in" detail entry as Super Admin (has users.manage)
    const adminSignedInItem = main.getByRole("link", { name: /System Administrator signed in/ }).first();
    await expect(adminSignedInItem).toBeVisible({ timeout: 15000 });
    const entryHref = await adminSignedInItem.getAttribute("href");
    expect(entryHref).toMatch(/^\/dashboard\/activity\/\d+$/);

    await adminSignedInItem.click();
    await expect(page).toHaveURL(/\/dashboard\/activity\/\d+$/, { timeout: 15000 });

    await expect(main.getByText(/^Sign-ins · EVT-\d{4}$/)).toBeVisible({ timeout: 15000 });
    await expect(main.getByRole("heading", { name: "System Administrator signed in" })).toBeVisible();
    await expect(main.getByRole("heading", { name: "What happened" })).toBeVisible();

    const detailSection = main.locator("section[aria-labelledby='entry-heading']");
    await expect(detailSection.locator("dd", { hasText: "Signed in" })).toBeVisible();
    await expect(detailSection.getByRole("link", { name: "System Administrator", exact: true })).toHaveAttribute(
      "href",
      "/dashboard/users/u_admin/edit",
    );
    await expect(detailSection.getByText(/Super Administrator/)).toBeVisible();
    await expect(detailSection.locator("dd", { hasText: /^EVT-\d{4}$/ })).toBeVisible();

    // Footer "See all activity by System Administrator" link works
    const seeAllLink = detailSection.getByRole("link", { name: "See all activity by System Administrator" });
    await expect(seeAllLink).toBeVisible();
    await seeAllLink.click();
    await expect(page).toHaveURL(/\/dashboard\/activity\?actor=System(\+|%20)Administrator/, { timeout: 15000 });

    // 2. Check failed sign-in entry shows "No account"
    await page.goto(`/dashboard/activity?q=${encodeURIComponent(unknownEmail)}`);
    const failedEntry = main.getByRole("link", { name: /Failed sign-in attempt/ }).first();
    await expect(failedEntry).toBeVisible({ timeout: 15000 });
    await failedEntry.click();
    await expect(main.getByRole("heading", { name: "Failed sign-in attempt" })).toBeVisible({ timeout: 15000 });
    await expect(main.locator("section[aria-labelledby='entry-heading']")).toContainText(`${unknownEmail} · No account`);

    // 3. Open unknown entry ID -> shows Entry not found + Back link
    await page.goto("/dashboard/activity/999999");
    await expect(main.getByRole("heading", { name: "Entry not found" })).toBeVisible({ timeout: 15000 });
    await main.getByRole("link", { name: "Back to system activity" }).click();
    await expect(page).toHaveURL(/\/dashboard\/activity$/);

    await signOut(page);

    // 4. Verify IT Staff (lacks users.manage) sees Done by as plain text without /dashboard/users/.../edit link
    await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");
    await page.goto(entryHref!);
    const itDetail = page.locator("main").locator("section[aria-labelledby='entry-heading']");
    await expect(itDetail).toBeVisible({ timeout: 15000 });
    await expect(itDetail.locator("dd", { hasText: "System Administrator · Super Administrator" })).toBeVisible();
    await expect(itDetail.locator("a[href^='/dashboard/users/']")).toHaveCount(0);
    await expect(itDetail.getByRole("link", { name: "See all activity by System Administrator" })).toBeVisible();

    await signOut(page);
  });
});

test.describe("AGAP System Activity - Route Handler Export Sync (Known Defect)", () => {
  test.fail(
    "KNOWN DEFECT: CSV export from /dashboard/records/archive route handler does not appear in /dashboard/activity",
    async ({ page }) => {
      await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");

      await page.goto("/dashboard/records?tab=weather");
      const exportLink = page.locator("main").getByRole("link", { name: "Export CSV" });
      await expect(exportLink).toBeVisible({ timeout: 15000 });
      const dlPromise = page.waitForEvent("download");
      await exportLink.click();
      await dlPromise;

      await page.goto("/dashboard/activity?category=records");
      const activitySection = page.locator("main").locator("section[aria-label='Activity']");
      await expect(activitySection.getByRole("link", { name: /Weather reports archive exported/ }).first()).toBeVisible({
        timeout: 5000,
      });
    },
  );
});
