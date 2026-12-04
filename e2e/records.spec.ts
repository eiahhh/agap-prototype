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

test.describe("AGAP Historical Records - Header Navigation & Route Access (RBAC)", () => {
  test("allows CDRRMO personnel (Officer and Head) to navigate to Records via header nav", async ({ page }) => {
    // 1. CDRRMO Officer
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");

    const header = page.locator("header");
    const recordsLink = header.getByRole("link", { name: "Records" });
    await expect(recordsLink).toBeVisible();
    await recordsLink.click();

    await expect(page).toHaveURL(/\/dashboard\/records$/);
    const main = page.locator("main");
    await expect(main.getByText("Historical records", { exact: true })).toBeVisible();
    await expect(main.getByRole("heading", { name: "Class suspension records" })).toBeVisible();
    await expect(
      main.getByText("Every published and cancelled notice, with the weather on the day it went out."),
    ).toBeVisible();

    await signOut(page);

    // 2. CDRRMO Head
    await loginAs(page, "head@cdrrmo.gov.ph", "Head@2026");
    const headRecordsLink = page.locator("header").getByRole("link", { name: "Records" });
    await expect(headRecordsLink).toBeVisible();
    await headRecordsLink.click();

    await expect(page).toHaveURL(/\/dashboard\/records$/);
    await expect(page.locator("main").getByRole("heading", { name: "Class suspension records" })).toBeVisible();

    await signOut(page);
  });

  test("redirects unauthenticated visitors to /login for /dashboard/records and /dashboard/records/export", async ({ page }) => {
    await page.goto("/dashboard/records");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "Sign in to AGAP" })).toBeVisible();

    await page.goto("/dashboard/records/export");
    await expect(page).toHaveURL(/\/login/);
  });

  test("redirects IT Staff to /unauthorized when visiting /dashboard/records and hides header link", async ({ page }) => {
    await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");

    await expect(page.locator("header").getByRole("link", { name: "Records" })).toBeHidden();

    await page.goto("/dashboard/records");
    await expect(page).toHaveURL(/\/unauthorized$/);
    await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();

    await page.goto("/dashboard/records/export");
    await expect(page).toHaveURL(/\/unauthorized$/);

    await signOut(page);
  });

  test("allows Super Admin to view /dashboard/records without notice links and download CSV", async ({ page }) => {
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");

    const recordsLink = page.locator("header").getByRole("link", { name: "Records" });
    await expect(recordsLink).toBeVisible();
    await recordsLink.click();

    await expect(page).toHaveURL(/\/dashboard\/records$/);
    const main = page.locator("main");
    await expect(main.getByRole("heading", { name: "Class suspension records" })).toBeVisible();

    // Notice titles render as plain text (no CDRRMO announcement deep links)
    const table = main.locator("section[aria-labelledby='records-heading'] table");
    await expect(table).toBeVisible({ timeout: 15000 });
    await expect(table.getByText("Suspension of classes in Barangay Sampaloc IV")).toBeVisible();
    await expect(table.locator("a[href^='/dashboard/announcements/']")).toHaveCount(0);

    // Super Admin can download CSV
    const downloadLink = main.getByRole("link", { name: "Download CSV" });
    await expect(downloadLink).toBeVisible();
    const downloadPromise = page.waitForEvent("download");
    await downloadLink.click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^agap-suspension-records-\d{4}-\d{2}-\d{2}\.csv$/);

    // Activity log also renders titles without notice links for Super Admin
    await main.getByRole("navigation", { name: "Records view" }).getByRole("link", { name: "Activity log" }).click();
    await expect(page).toHaveURL(/\/dashboard\/records\?view=activity$/);
    const activitySection = main.locator("section[aria-labelledby='activity-heading']");
    await expect(activitySection).toBeVisible({ timeout: 15000 });
    await expect(activitySection.locator("a[href^='/dashboard/announcements/']")).toHaveCount(0);

    await signOut(page);
  });
});

test.describe("AGAP Historical Records - Summary Cards, Charts & Records Table", () => {
  test("displays view tabs, summary metrics, charts, and historical records table with deep links", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await page.goto("/dashboard/records");

    const main = page.locator("main");

    // 1. View tabs ("Records" active, "Activity log" available)
    const viewNav = main.getByRole("navigation", { name: "Records view" });
    await expect(viewNav).toBeVisible({ timeout: 10000 });
    await expect(viewNav.getByRole("link", { name: "Records" })).toHaveAttribute("aria-current", "page");
    await expect(viewNav.getByRole("link", { name: "Activity log" })).toBeVisible();

    // 2. Summary section & stat cards (scope to dl to avoid matching sr-only Bar_chart table headers)
    const summarySection = main.locator("section[aria-labelledby='summary-heading']");
    await expect(summarySection).toBeVisible();
    const summaryStats = summarySection.locator("dl");
    await expect(summaryStats.getByText("Published", { exact: true })).toBeVisible();
    await expect(summaryStats.getByText("Cancelled", { exact: true })).toBeVisible();
    await expect(summaryStats.getByText("Updated after publishing", { exact: true })).toBeVisible();
    await expect(summaryStats.getByText("Published on high-risk days", { exact: true })).toBeVisible();

    // Charts & level breakdown
    await expect(summarySection.getByRole("heading", { name: "Published per day" })).toBeVisible();
    await expect(summarySection.getByRole("heading", { name: "Published by level" })).toBeVisible();
    await expect(summarySection.getByText("All levels, public and private")).toBeVisible();
    await expect(summarySection.getByText("Preschool to Elementary")).toBeVisible();
    await expect(summarySection.getByText("Preschool to Senior High School")).toBeVisible();
    await expect(summarySection.getByText("College and graduate school")).toBeVisible();

    // 3. Records table section
    const recordsSection = main.locator("section[aria-labelledby='records-heading']");
    await expect(recordsSection).toBeVisible();
    await expect(recordsSection.locator("#records-heading")).toHaveText(/\d+ records?/);
    await expect(recordsSection.getByRole("link", { name: "Download CSV" })).toBeVisible();

    const table = recordsSection.getByRole("table");
    await expect(table).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "Date" })).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "Notice" })).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "Outcome" })).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "Weather that day" })).toBeVisible();

    // Verify seeded published, cancelled, and archived rows plus weather metadata
    await expect(table.getByRole("link", { name: "Suspension of classes in Barangay Sampaloc IV" })).toBeVisible();
    await expect(table.getByRole("link", { name: "Suspension of classes, College level" })).toBeVisible();
    await expect(table.getByText("Cancelled", { exact: true }).first()).toBeVisible();
    await expect(table.getByText("Archived", { exact: true }).first()).toBeVisible();
    await expect(table.getByText(/Peak \d+(\.\d+)? mm\/hr/).first()).toBeVisible();

    // 4. Deep link to announcement details
    const sampleNotice = table.getByRole("link", { name: "Suspension of classes in Barangay Sampaloc IV" });
    await expect(sampleNotice).toHaveAttribute("href", /\/dashboard\/announcements\/.+/);
    await sampleNotice.click();
    await expect(page).toHaveURL(/\/dashboard\/announcements\/.+$/, { timeout: 15000 });

    await signOut(page);
  });
});

test.describe("AGAP Historical Records - Search, Date Range, Level & Outcome Filtering", () => {
  test("filters records by search query, level, outcome, date range, and clears filters", async ({ page }) => {
    test.slow();

    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await page.goto("/dashboard/records");

    const main = page.locator("main");
    const filterForm = main.getByRole("search", { name: "Filter records" });
    await expect(filterForm).toBeVisible({ timeout: 10000 });

    const recordsHeading = main.locator("#records-heading");
    const initialHeading = await recordsHeading.textContent();

    // 1. Filter by search query (q=Sampaloc)
    await filterForm.getByLabel("Search").fill("Sampaloc");
    await filterForm.getByRole("button", { name: "Apply filters" }).click();

    await expect(page).toHaveURL(/\/dashboard\/records\?.*q=Sampaloc/);
    await expect(recordsHeading).toHaveText("1 record match your filters", { timeout: 15000 });
    await expect(main.getByRole("link", { name: "Suspension of classes in Barangay Sampaloc IV" })).toBeVisible();
    await expect(main.getByRole("link", { name: "Suspension of classes, College level" })).toHaveCount(0);

    // Clear filters resets URL and restores full record list
    const clearLink = main.getByRole("link", { name: "Clear filters" });
    await expect(clearLink).toBeVisible();
    await clearLink.click();
    await expect(page).toHaveURL(/\/dashboard\/records$/);
    await expect(recordsHeading).toHaveText(initialHeading ?? /\d+ records/, { timeout: 15000 });

    // 2. Filter by Level (college) — reload page so uncontrolled <select defaultValue> starts clean
    await page.goto("/dashboard/records");
    await expect(filterForm).toBeVisible({ timeout: 15000 });
    await filterForm.getByLabel("Levels").selectOption("college");
    await filterForm.getByRole("button", { name: "Apply filters" }).click();

    await expect(page).toHaveURL(/level=college/);
    await expect(recordsHeading).toHaveText(/\d+ records? match your filters/, { timeout: 15000 });
    await expect(main.getByRole("link", { name: "Suspension of classes, College level" })).toBeVisible();
    await expect(main.getByRole("link", { name: "Suspension of classes in Barangay Sampaloc IV" })).toHaveCount(0);

    // 3. Filter by Outcome (cancelled)
    await page.goto("/dashboard/records");
    await expect(filterForm).toBeVisible({ timeout: 15000 });
    await filterForm.getByLabel("Outcome").selectOption("cancelled");
    await filterForm.getByRole("button", { name: "Apply filters" }).click();

    await expect(page).toHaveURL(/outcome=cancelled/);
    await expect(recordsHeading).toHaveText(/\d+ records? match your filters/, { timeout: 15000 });
    const recordsTable = main.locator("section[aria-labelledby='records-heading'] table");
    await expect(recordsTable.getByRole("link", { name: "Suspension of classes, College level" })).toBeVisible();
    await expect(recordsTable.locator("tbody tr").first().getByText("Cancelled", { exact: true })).toBeVisible();

    // 4. Filter by Date Range (today in Asia/Manila)
    await page.goto("/dashboard/records");
    await expect(filterForm).toBeVisible({ timeout: 15000 });
    const todayManila = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(Date.now());
    await filterForm.getByLabel("From").fill(todayManila);
    await filterForm.getByLabel("To").fill(todayManila);
    await filterForm.getByRole("button", { name: "Apply filters" }).click();

    await expect(page).toHaveURL(new RegExp(`from=${todayManila}.*to=${todayManila}`));
    await expect(recordsHeading).toHaveText(/\d+ records? match your filters/, { timeout: 15000 });
    await expect(main.getByRole("link", { name: "Suspension of classes in Barangay Sampaloc IV" })).toBeVisible();

    // 5. Empty filter result state hides CSV download button
    await page.goto("/dashboard/records");
    await expect(filterForm).toBeVisible({ timeout: 15000 });
    await filterForm.getByLabel("Search").fill("zzznonexistent_qa_filter_999");
    await filterForm.getByRole("button", { name: "Apply filters" }).click();

    await expect(recordsHeading).toHaveText("0 records match your filters", { timeout: 15000 });
    await expect(main.getByText("No records match these filters.")).toBeVisible();
    await expect(main.getByRole("link", { name: "Download CSV" })).toHaveCount(0);

    await signOut(page);
  });
});

test.describe("AGAP Historical Records - CSV Export", () => {
  test("downloads full and filtered historical records as UTF-8 BOM CSV", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await page.goto("/dashboard/records");

    const main = page.locator("main");
    const downloadLink = main.getByRole("link", { name: "Download CSV" });
    await expect(downloadLink).toBeVisible({ timeout: 10000 });
    await expect(downloadLink).toHaveAttribute("href", "/dashboard/records/export");

    // 1. Download unfiltered CSV
    const fullDownloadPromise = page.waitForEvent("download");
    await downloadLink.click();
    const fullDownload = await fullDownloadPromise;
    expect(fullDownload.suggestedFilename()).toMatch(/^agap-suspension-records-\d{4}-\d{2}-\d{2}\.csv$/);

    const fullPath = await fullDownload.path();
    expect(fullPath).toBeTruthy();
    const fullCsv = fs.readFileSync(fullPath!, "utf8");
    expect(fullCsv.charCodeAt(0)).toBe(0xfeff);

    const fullLines = fullCsv.replace(/^\uFEFF/, "").trimEnd().split("\r\n");
    expect(fullLines[0]).toBe(
      "Date (Manila),Title,Levels,Coverage,Outcome,Times updated,Archived,Weather risk,Peak rainfall (mm/hr),Rainfall warning,Message",
    );
    expect(fullLines.length).toBeGreaterThan(1);

    // 2. Apply cancelled filter and verify Download CSV link carries query params and filtered CSV
    const filterForm = main.getByRole("search", { name: "Filter records" });
    await filterForm.getByLabel("Outcome").selectOption("cancelled");
    await filterForm.getByRole("button", { name: "Apply filters" }).click();

    await expect(page).toHaveURL(/outcome=cancelled/);
    const filteredDownloadLink = main.getByRole("link", { name: "Download CSV" });
    await expect(filteredDownloadLink).toHaveAttribute("href", "/dashboard/records/export?outcome=cancelled");

    const filteredDownloadPromise = page.waitForEvent("download");
    await filteredDownloadLink.click();
    const filteredDownload = await filteredDownloadPromise;
    const filteredPath = await filteredDownload.path();
    const filteredCsv = fs.readFileSync(filteredPath!, "utf8");
    const filteredRows = filteredCsv.replace(/^\uFEFF/, "").trimEnd().split("\r\n").slice(1);
    expect(filteredRows.length).toBeGreaterThan(0);
    expect(filteredRows.every((row) => row.includes(",Cancelled,"))).toBe(true);

    await signOut(page);
  });
});

test.describe("AGAP Historical Records - Activity Log View & Action Filtering", () => {
  test("switches to Activity log tab, filters by action, paginates if multi-page, and opens linked notice", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await page.goto("/dashboard/records");

    const main = page.locator("main");
    const viewNav = main.getByRole("navigation", { name: "Records view" });
    await expect(viewNav).toBeVisible({ timeout: 10000 });

    // 1. Switch to Activity log tab
    const activityTab = viewNav.getByRole("link", { name: "Activity log" });
    await activityTab.click();

    await expect(page).toHaveURL(/\/dashboard\/records\?view=activity$/);
    await expect(activityTab).toHaveAttribute("aria-current", "page");

    const activityHeading = main.locator("#activity-heading");
    await expect(activityHeading).toHaveText(/\d+ entr(y|ies)/);
    const activityList = main.locator("section[aria-labelledby='activity-heading'] ol");
    await expect(activityList.locator("li").first()).toBeVisible();

    // 2. Test pagination on Activity log if multiple pages exist
    const paginationNav = main.getByRole("navigation", { name: "Pages" });
    if (await paginationNav.isVisible()) {
      await expect(paginationNav.getByText(/^Page 1 of \d+$/)).toBeVisible();
      await paginationNav.getByRole("link", { name: "Next" }).click();
      await expect(page).toHaveURL(/view=activity.*page=2|page=2.*view=activity/);
      await expect(paginationNav.getByText(/^Page 2 of \d+$/)).toBeVisible();
      await paginationNav.getByRole("link", { name: "Previous" }).click();
      await expect(paginationNav.getByText(/^Page 1 of \d+$/)).toBeVisible();
    }

    // 3. Filter activity by "Approved"
    const filterActivityForm = main.locator("form[aria-label='Filter activity']");
    await expect(filterActivityForm).toBeVisible();
    await filterActivityForm.getByLabel("Action").selectOption("Approved");
    await filterActivityForm.getByRole("button", { name: "Apply" }).click();

    await expect(page).toHaveURL(/view=activity/);
    await expect(page).toHaveURL(/action=Approved/);
    await expect(activityHeading).toHaveText(/\d+ entr(y|ies)/);
    await expect(activityList.getByText("Approved", { exact: true }).first()).toBeVisible();
    await expect(activityList.getByText("by CDRRMO Head").first()).toBeVisible();
    await expect(activityList.getByText("Matches the Yellow warning. Approved.")).toBeVisible();

    // 4. Click notice link from activity log entry
    const linkedNotice = activityList.getByRole("link", { name: "Suspension of classes due to heavy rainfall" }).first();
    await expect(linkedNotice).toBeVisible();
    await linkedNotice.click();
    await expect(page).toHaveURL(/\/dashboard\/announcements\/.+$/, { timeout: 15000 });

    await signOut(page);
  });
});
