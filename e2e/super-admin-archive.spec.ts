import fs from "node:fs";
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

test.describe("AGAP Super Admin Archive - Header Navigation & Route Access (RBAC)", () => {
  test("allows Super Admin to navigate to Historical Records via header nav and see archive tabs", async ({ page }) => {
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");

    const header = page.locator("header");
    const recordsLink = header.getByRole("link", { name: "Records" });
    await expect(recordsLink).toBeVisible();
    await recordsLink.click();

    await expect(page).toHaveURL(/\/dashboard\/records$/, { timeout: 15000 });
    const main = page.locator("main");

    await expect(main.getByText("Searchable archive", { exact: true })).toBeVisible({ timeout: 15000 });
    await expect(main.getByRole("heading", { name: "Historical records" })).toBeVisible();
    await expect(
      main.getByText("Read-only archive of announcements, weather observations, and account changes."),
    ).toBeVisible();

    const tabNav = main.getByRole("navigation", { name: "Record type" });
    await expect(tabNav).toBeVisible();
    await expect(tabNav.getByRole("link", { name: "Announcements" })).toHaveAttribute("aria-current", "page");
    await expect(tabNav.getByRole("link", { name: "Weather reports" })).toBeVisible();
    await expect(tabNav.getByRole("link", { name: "Account changes" })).toBeVisible();

    await expect(main.getByRole("link", { name: "Export CSV" })).toBeVisible();
    await expect(main.getByText("Records are retained for audit and cannot be edited or deleted.")).toBeVisible();

    await signOut(page);
  });

  test("keeps CDRRMO Officer and Head on the CDRRMO Class suspension records view", async ({ page }) => {
    const accounts = [
      { email: "cdrrmo@cdrrmo.gov.ph", password: "Cdrrmo@2026" },
      { email: "head@cdrrmo.gov.ph", password: "Head@2026" },
    ];

    for (const account of accounts) {
      await loginAs(page, account.email, account.password);

      const recordsLink = page.locator("header").getByRole("link", { name: "Records" });
      await expect(recordsLink).toBeVisible();
      await recordsLink.click();

      await expect(page).toHaveURL(/\/dashboard\/records$/, { timeout: 15000 });
      const main = page.locator("main");

      await expect(main.getByRole("heading", { name: "Class suspension records" })).toBeVisible({ timeout: 15000 });
      await expect(main.getByText("Searchable archive")).toHaveCount(0);
      await expect(main.getByRole("navigation", { name: "Record type" })).toHaveCount(0);

      await signOut(page);
    }
  });

  test("redirects unauthenticated visitors to /login for /dashboard/records and /dashboard/records/archive", async ({
    page,
  }) => {
    await page.goto("/dashboard/records");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "Sign in to AGAP" })).toBeVisible();

    await page.goto("/dashboard/records/archive");
    await expect(page).toHaveURL(/\/login/);
  });

  test("redirects IT Staff to /unauthorized and hides Records header link", async ({ page }) => {
    await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");

    await expect(page.locator("header").getByRole("link", { name: "Records" })).toBeHidden();

    await page.goto("/dashboard/records");
    await expect(page).toHaveURL(/\/unauthorized$/);
    await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();

    await page.goto("/dashboard/records/archive");
    await expect(page).toHaveURL(/\/unauthorized$/);

    await signOut(page);
  });
});

test.describe("AGAP Super Admin Archive - Tabs, Search, From-Date Filter & Pagination", () => {
  test("switches tabs cleanly and resets tab filters on tab switch", async ({ page }) => {
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    await page.goto("/dashboard/records");

    const main = page.locator("main");
    const tabNav = main.getByRole("navigation", { name: "Record type" });
    await expect(tabNav).toBeVisible({ timeout: 15000 });

    // 1. Announcements tab (default)
    await expect(tabNav.getByRole("link", { name: "Announcements" })).toHaveAttribute("aria-current", "page");
    await expect(main.getByRole("search", { name: "Filter announcements" })).toBeVisible();
    await expect(main.getByPlaceholder("Search announcements...")).toBeVisible();

    // 2. Weather reports tab
    await tabNav.getByRole("link", { name: "Weather reports" }).click();
    await expect(page).toHaveURL(/\/dashboard\/records\?tab=weather$/);
    await expect(tabNav.getByRole("link", { name: "Weather reports" })).toHaveAttribute("aria-current", "page");
    await expect(main.getByRole("search", { name: "Filter weather reports" })).toBeVisible();
    await expect(main.getByPlaceholder("Search weather reports...")).toBeVisible();

    // 3. Account changes tab
    await tabNav.getByRole("link", { name: "Account changes" }).click();
    await expect(page).toHaveURL(/\/dashboard\/records\?tab=accounts$/);
    await expect(tabNav.getByRole("link", { name: "Account changes" })).toHaveAttribute("aria-current", "page");
    await expect(main.getByRole("search", { name: "Filter account changes" })).toBeVisible();
    await expect(main.getByPlaceholder("Search account changes...")).toBeVisible();

    // 4. Back to Announcements
    await tabNav.getByRole("link", { name: "Announcements" }).click();
    await expect(page).toHaveURL(/\/dashboard\/records$/);

    await signOut(page);
  });

  test("filters Announcements by search query and from-date, paginates, and shows empty state", async ({ page }) => {
    test.slow();

    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    await page.goto("/dashboard/records");

    const main = page.locator("main");
    const filterForm = main.getByRole("search", { name: "Filter announcements" });
    await expect(filterForm).toBeVisible({ timeout: 15000 });

    const table = main.locator("section[aria-label='Records'] table");
    await expect(table).toBeVisible();

    // Table columns & seeded plain-text AGP announcement rows
    await expect(table.getByRole("columnheader", { name: "Record", exact: true })).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "Recorded by", exact: true })).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "Date", exact: true })).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "Status", exact: true })).toBeVisible();
    await expect(table.getByText(/^AGP-\d{4}-\d{3}$/).first()).toBeVisible();
    await expect(table.locator("a[href^='/dashboard/announcements/']")).toHaveCount(0);

    // 1. Pagination check on unfiltered Announcements (when >10 notices exist)
    const paginationNav = main.getByRole("navigation", { name: "Pages" });
    if (await paginationNav.isVisible()) {
      await expect(paginationNav.getByText(/^Showing 1–10 of \d+$/)).toBeVisible();
      await paginationNav.getByRole("link", { name: "Next" }).click();
      await expect(page).toHaveURL(/page=2/);
      await expect(paginationNav.getByRole("link", { name: "Previous" })).toBeVisible();
      await paginationNav.getByRole("link", { name: "Previous" }).click();
      await expect(page).toHaveURL(/\/dashboard\/records$/);
    }

    // 2. Search for "Sampaloc"
    await filterForm.getByPlaceholder("Search announcements...").fill("Sampaloc");
    await filterForm.getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(/\/dashboard\/records\?.*q=Sampaloc/);
    await expect(table.getByText("Suspension of classes in Barangay Sampaloc IV")).toBeVisible({ timeout: 15000 });
    await expect(table.getByText("Suspension of classes, College level")).toHaveCount(0);

    // 3. Filter by from-date (yesterday inclusive covers both fresh and prior-day dev server seeds)
    await page.goto("/dashboard/records");
    await expect(filterForm).toBeVisible({ timeout: 15000 });
    const yesterdayManila = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(Date.now() - 24 * 60 * 60 * 1000);
    await filterForm.locator("input[name='from']").fill(yesterdayManila);
    await filterForm.getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(new RegExp(`from=${yesterdayManila}`));
    await expect(table.getByText("Suspension of classes in Barangay Sampaloc IV")).toBeVisible({ timeout: 15000 });

    // 4. Non-existent search shows empty state & Clear filters
    await page.goto("/dashboard/records");
    await expect(filterForm).toBeVisible({ timeout: 15000 });
    await filterForm.getByPlaceholder("Search announcements...").fill("zzznonexistent_qa_filter_999");
    await filterForm.getByRole("button", { name: "Search" }).click();
    await expect(main.getByText("No records match these filters.")).toBeVisible({ timeout: 15000 });
    await expect(main.getByRole("link", { name: "Clear filters" })).toBeVisible();
    await main.getByRole("link", { name: "Clear filters" }).click();
    await expect(page).toHaveURL(/\/dashboard\/records$/);

    await signOut(page);
  });

  test("displays 90-day Weather reports table, paginates, and filters by search and from-date", async ({ page }) => {
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    await page.goto("/dashboard/records?tab=weather");

    const main = page.locator("main");
    const filterForm = main.getByRole("search", { name: "Filter weather reports" });
    await expect(filterForm).toBeVisible({ timeout: 15000 });

    const table = main.locator("section[aria-label='Records'] table");
    await expect(table).toBeVisible();
    await expect(table.getByText(/^WX-\d{8}$/).first()).toBeVisible();
    await expect(table.getByText(/Heat index \d+°C/).first()).toBeVisible();
    await expect(table.getByText("PAGASA sample feed").first()).toBeVisible();
    await expect(table.getByText("Recorded", { exact: true }).first()).toBeVisible();

    // 90 daily weather reports -> paginate 10 per page
    const paginationNav = main.getByRole("navigation", { name: "Pages" });
    await expect(paginationNav).toBeVisible();
    await expect(paginationNav.getByText("Showing 1–10 of 90")).toBeVisible();
    await paginationNav.getByRole("link", { name: "Next" }).click();
    await expect(page).toHaveURL(/tab=weather.*page=2|page=2.*tab=weather/);
    await expect(paginationNav.getByText("Showing 11–20 of 90")).toBeVisible();
    await paginationNav.getByRole("link", { name: "Previous" }).click();
    await expect(paginationNav.getByText("Showing 1–10 of 90")).toBeVisible();

    // Filter by from-date (yesterday inclusive)
    const yesterdayManila = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(Date.now() - 24 * 60 * 60 * 1000);
    await filterForm.locator("input[name='from']").fill(yesterdayManila);
    await filterForm.getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(new RegExp(`tab=weather.*from=${yesterdayManila}`));
    await expect(table).toBeVisible({ timeout: 15000 });

    await signOut(page);
  });

  test("records live role permission updates in Account changes tab and handles empty filter state", async ({ page }) => {
    test.slow();

    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");

    // 1. Trigger a real account/permission change on /dashboard/roles so Account changes has a guaranteed entry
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
      // 2. Open Account changes archive tab and verify ACC entry + Completed badge
      await page.goto("/dashboard/records?tab=accounts");
      const main = page.locator("main");
      const table = main.locator("section[aria-label='Records'] table");
      await expect(table).toBeVisible({ timeout: 15000 });
      await expect(table.getByText(/^ACC-\d{4}$/).first()).toBeVisible();
      await expect(table.getByText(/Role permission updated · IT Staff/).first()).toBeVisible();
      await expect(table.getByText("Completed", { exact: true }).first()).toBeVisible();

      // 3. Filter Account changes with non-matching query -> empty state + Clear filters
      const filterForm = main.getByRole("search", { name: "Filter account changes" });
      const searchBox = filterForm.getByPlaceholder("Search account changes...");
      await searchBox.fill("zzznonexistent_qa_filter_999");
      await searchBox.press("Enter");

      await expect(page).toHaveURL(/tab=accounts.*q=zzznonexistent_qa_filter_999/, { timeout: 15000 });
      await expect(main.getByText("No records match these filters.")).toBeVisible({ timeout: 15000 });
      await expect(main.getByRole("link", { name: "Clear filters" })).toBeVisible();
      await main.getByRole("link", { name: "Clear filters" }).click();
      await expect(page).toHaveURL(/\/dashboard\/records\?tab=accounts$/, { timeout: 15000 });
    } finally {
      // Restore default permission state
      await page.goto("/dashboard/roles");
      const restoreSwitch = page.locator("main").getByRole("switch", { name: "Export historical records for IT Staff" });
      await expect(restoreSwitch).toBeVisible({ timeout: 15000 });
      const isNowChecked = (await restoreSwitch.getAttribute("aria-checked")) === "true";
      if (isNowChecked !== wasChecked) {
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

test.describe("AGAP Super Admin Archive - CSV Export", () => {
  test("downloads Announcements, Weather reports, Account changes and filtered archive CSVs with UTF-8 BOM", async ({
    page,
  }) => {
    test.slow();

    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");
    await page.goto("/dashboard/records");

    const main = page.locator("main");
    const exportLink = main.getByRole("link", { name: "Export CSV" });
    await expect(exportLink).toBeVisible({ timeout: 15000 });

    // 1. Announcements CSV (default tab)
    await expect(exportLink).toHaveAttribute("href", "/dashboard/records/archive");
    const fullDownloadPromise = page.waitForEvent("download");
    await exportLink.click();
    const fullDownload = await fullDownloadPromise;
    expect(fullDownload.suggestedFilename()).toMatch(/^agap-announcements-\d{4}-\d{2}-\d{2}\.csv$/);

    const fullCsv = fs.readFileSync((await fullDownload.path())!, "utf8");
    expect(fullCsv.charCodeAt(0)).toBe(0xfeff);
    const fullLines = fullCsv.replace(/^\uFEFF/, "").trimEnd().split("\r\n");
    expect(fullLines[0]).toBe("ID,Record,Recorded by,Date,Status");
    expect(fullLines.length).toBeGreaterThan(1);

    // 2. Weather reports CSV
    await main.getByRole("navigation", { name: "Record type" }).getByRole("link", { name: "Weather reports" }).click();
    await expect(page).toHaveURL(/\/dashboard\/records\?tab=weather$/);
    const weatherExportLink = main.getByRole("link", { name: "Export CSV" });
    await expect(weatherExportLink).toHaveAttribute("href", "/dashboard/records/archive?tab=weather");

    const weatherDownloadPromise = page.waitForEvent("download");
    await weatherExportLink.click();
    const weatherDownload = await weatherDownloadPromise;
    expect(weatherDownload.suggestedFilename()).toMatch(/^agap-weather-\d{4}-\d{2}-\d{2}\.csv$/);

    const weatherCsv = fs.readFileSync((await weatherDownload.path())!, "utf8");
    expect(weatherCsv.charCodeAt(0)).toBe(0xfeff);
    const weatherLines = weatherCsv.replace(/^\uFEFF/, "").trimEnd().split("\r\n");
    expect(weatherLines[0]).toBe("ID,Record,Recorded by,Date,Status");
    expect(weatherLines.length).toBe(91); // header + 90 daily weather reports

    // 3. Account changes CSV
    await main.getByRole("navigation", { name: "Record type" }).getByRole("link", { name: "Account changes" }).click();
    await expect(page).toHaveURL(/\/dashboard\/records\?tab=accounts$/);
    const accountsExportLink = main.getByRole("link", { name: "Export CSV" });
    await expect(accountsExportLink).toHaveAttribute("href", "/dashboard/records/archive?tab=accounts");

    const accountsDownloadPromise = page.waitForEvent("download");
    await accountsExportLink.click();
    const accountsDownload = await accountsDownloadPromise;
    expect(accountsDownload.suggestedFilename()).toMatch(/^agap-accounts-\d{4}-\d{2}-\d{2}\.csv$/);

    const accountsCsv = fs.readFileSync((await accountsDownload.path())!, "utf8");
    expect(accountsCsv.charCodeAt(0)).toBe(0xfeff);
    const accountsLines = accountsCsv.replace(/^\uFEFF/, "").trimEnd().split("\r\n");
    expect(accountsLines[0]).toBe("ID,Record,Recorded by,Date,Status");
    expect(accountsLines.length).toBeGreaterThanOrEqual(1);

    // 4. Filtered Announcements CSV (?q=Sampaloc -> /dashboard/records/archive?q=Sampaloc)
    await page.goto("/dashboard/records");
    const filterForm = main.getByRole("search", { name: "Filter announcements" });
    await expect(filterForm).toBeVisible({ timeout: 15000 });
    await filterForm.getByPlaceholder("Search announcements...").fill("Sampaloc");
    await filterForm.getByRole("button", { name: "Search" }).click();

    await expect(page).toHaveURL(/\/dashboard\/records\?.*q=Sampaloc/);
    const filteredExportLink = main.getByRole("link", { name: "Export CSV" });
    await expect(filteredExportLink).toHaveAttribute("href", "/dashboard/records/archive?q=Sampaloc");

    const filteredDownloadPromise = page.waitForEvent("download");
    await filteredExportLink.click();
    const filteredDownload = await filteredDownloadPromise;
    const filteredCsv = fs.readFileSync((await filteredDownload.path())!, "utf8");
    const filteredRows = filteredCsv.replace(/^\uFEFF/, "").trimEnd().split("\r\n").slice(1);
    expect(filteredRows.length).toBeGreaterThan(0);
    expect(filteredRows.every((row) => row.includes("Sampaloc"))).toBe(true);

    await signOut(page);
  });
});
