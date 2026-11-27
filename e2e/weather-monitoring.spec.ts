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

test.describe("AGAP Weather Monitoring - Page Shell & Navigation", () => {
  test("allows CDRRMO personnel to navigate to Weather Monitoring via header nav", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");

    const header = page.locator("header");
    const weatherLink = header.getByRole("link", { name: "Weather" });
    await expect(weatherLink).toBeVisible();
    await weatherLink.click();

    await expect(page).toHaveURL(/\/dashboard\/weather$/);

    const main = page.locator("main");
    await expect(main.getByText("Weather monitoring", { exact: true })).toBeVisible();
    await expect(main.getByRole("heading", { name: "Dasmariñas City weather" })).toBeVisible();
    await expect(
      main.getByText("Real-time conditions, station readings, how they line up with class suspension advisories, and past weather.")
    ).toBeVisible();

    await signOut(page);
  });
});

test.describe("AGAP Weather Monitoring - Live Weather & Risk Widgets", () => {
  test("displays live weather metrics, city risk level, PAGASA warnings, forecast, and flood-prone barangays", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await page.goto("/dashboard/weather");

    const main = page.locator("main");

    // Live weather heading
    await expect(main.getByRole("heading", { name: "Live weather & risk monitoring" })).toBeVisible();
    await expect(main.getByText(/Dasmariñas.*Updated/).first()).toBeVisible();

    // City risk card
    const cityRiskBadge = page.getByTestId("city-risk");
    await expect(cityRiskBadge).toBeVisible();
    await expect(cityRiskBadge).toHaveText(/Low|Moderate|High|Critical/);

    // Current conditions card
    const currentConditions = page.locator("div.p-5", { has: page.getByRole("heading", { name: "Current conditions" }) });
    await expect(currentConditions).toBeVisible();
    await expect(currentConditions.getByText(/°C/).first()).toBeVisible();
    await expect(currentConditions.getByText("Rainfall")).toBeVisible();
    await expect(currentConditions.getByText("Wind")).toBeVisible();
    await expect(currentConditions.getByText("Heat index")).toBeVisible();
    await expect(currentConditions.getByText("Humidity")).toBeVisible();

    // PAGASA warnings card
    await expect(page.getByRole("heading", { name: "PAGASA warnings", exact: true })).toBeVisible();

    // Forecast and flood-prone barangays
    await expect(page.getByRole("heading", { name: "Next 6 hours", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Flood-prone barangays", exact: true })).toBeVisible();

    await signOut(page);
  });
});

test.describe("AGAP Weather Monitoring - Monitoring Stations & 24h Outlook", () => {
  test("renders station readings table and 24-hour rainfall outlook chart", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await page.goto("/dashboard/weather");

    const main = page.locator("main");

    // Section header
    await expect(main.getByRole("heading", { name: "Stations & outlook" })).toBeVisible();

    // Monitoring stations table
    await expect(page.getByRole("heading", { name: "Monitoring stations", exact: true })).toBeVisible();
    const stationsTable = main.locator("table", { hasText: "Rain now" });
    await expect(stationsTable).toBeVisible();
    await expect(stationsTable.getByRole("columnheader", { name: "Station" })).toBeVisible();
    await expect(stationsTable.getByRole("columnheader", { name: "Rain now" })).toBeVisible();
    await expect(stationsTable.getByRole("columnheader", { name: "Last 24 h" })).toBeVisible();
    await expect(stationsTable.getByRole("columnheader", { name: "River level" })).toBeVisible();
    await expect(stationsTable.getByRole("columnheader", { name: "Status" })).toBeVisible();

    // 24-hour rainfall outlook
    await expect(page.getByRole("heading", { name: "24-hour rainfall outlook", exact: true })).toBeVisible();
    await expect(main.getByText(/Peak of .* mm\/hr expected around/)).toBeVisible();
    await expect(main.getByText("Dashed lines mark the PAGASA rainfall warning levels.")).toBeVisible();

    // Accessible bar chart data table summary toggle
    const outlookChart = main.locator("figure", { hasText: "Show data table" }).first();
    await expect(outlookChart).toBeVisible();

    await signOut(page);
  });
});

test.describe("AGAP Weather Monitoring - Advisory Correlation", () => {
  test("displays risk recommendation banner, correlation table, and missed suspension alerts", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await page.goto("/dashboard/weather");

    const main = page.locator("main");

    // Section header
    await expect(main.getByRole("heading", { name: "Advisory correlation" })).toBeVisible();

    // Recommendation card
    await expect(main.getByText("Current risk")).toBeVisible();
    const recommendationHeading = main.getByRole("heading", { name: "Advisory correlation" })
      .locator("xpath=following-sibling::div[1]");
    await expect(recommendationHeading).toBeVisible();

    // Advisories vs. weather that day card & table
    await expect(page.getByRole("heading", { name: "Advisories vs. weather that day", exact: true })).toBeVisible();
    const correlationTable = main.locator("table", { hasText: "Weather that day" });
    await expect(correlationTable).toBeVisible();
    await expect(correlationTable.getByRole("columnheader", { name: "Advisory" })).toBeVisible();
    await expect(correlationTable.getByRole("columnheader", { name: "Weather that day" })).toBeVisible();
    await expect(correlationTable.getByRole("columnheader", { name: "Check" })).toBeVisible();

    // High-risk days without a suspension card
    await expect(page.getByRole("heading", { name: "High-risk days without a suspension", exact: true })).toBeVisible();

    await signOut(page);
  });
});

test.describe("AGAP Weather Monitoring - Historical Weather Analysis & Range Filters", () => {
  test("renders summary metrics, interactive range filters, charts, and daily log", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await page.goto("/dashboard/weather");

    const main = page.locator("main");

    // Section header
    await expect(main.getByRole("heading", { name: "Historical weather analysis" })).toBeVisible();

    // Summary statistics cards
    await expect(main.getByText("Total rainfall", { exact: true })).toBeVisible();
    await expect(main.getByText("Rainy days", { exact: true })).toBeVisible();
    await expect(main.getByText("Rainfall warning days", { exact: true })).toBeVisible();
    await expect(main.getByText("High-risk days", { exact: true })).toBeVisible();
    await expect(main.getByText("Days with suspensions", { exact: true })).toBeVisible();
    await expect(main.getByText("Wettest day", { exact: true })).toBeVisible();

    // Charts
    await expect(page.getByRole("heading", { name: "Peak rainfall rate per day", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Highest heat index per day", exact: true })).toBeVisible();

    // Daily log table
    await expect(page.getByRole("heading", { name: "Daily log", exact: true })).toBeVisible();
    const dailyLogTable = main.locator("table", { hasText: "Total rain" });
    await expect(dailyLogTable).toBeVisible();
    await expect(dailyLogTable.getByRole("columnheader", { name: "Date" })).toBeVisible();
    await expect(dailyLogTable.getByRole("columnheader", { name: "Total rain" })).toBeVisible();
    await expect(dailyLogTable.getByRole("columnheader", { name: "Peak" })).toBeVisible();
    await expect(dailyLogTable.getByRole("columnheader", { name: "Warning" })).toBeVisible();
    await expect(dailyLogTable.getByRole("columnheader", { name: "Heat index" })).toBeVisible();
    await expect(dailyLogTable.getByRole("columnheader", { name: "Wind" })).toBeVisible();
    await expect(dailyLogTable.getByRole("columnheader", { name: "Risk" })).toBeVisible();
    await expect(dailyLogTable.getByRole("columnheader", { name: "Suspension" })).toBeVisible();

    // Interactive Range Filter Navigation
    const rangeNav = main.getByRole("navigation", { name: "History range" });
    await expect(rangeNav).toBeVisible();

    // 1. Switch to 7 days
    const range7Link = rangeNav.getByRole("link", { name: "7 days" });
    await range7Link.click();
    await expect(page).toHaveURL(/\/dashboard\/weather\?range=7#history$/);
    await expect(range7Link).toHaveAttribute("aria-current", "page");

    // 2. Switch to 30 days
    const range30Link = rangeNav.getByRole("link", { name: "30 days" });
    await range30Link.click();
    await expect(page).toHaveURL(/\/dashboard\/weather\?range=30#history$/);
    await expect(range30Link).toHaveAttribute("aria-current", "page");

    // 3. Switch back to 14 days
    const range14Link = rangeNav.getByRole("link", { name: "14 days" });
    await range14Link.click();
    await expect(page).toHaveURL(/\/dashboard\/weather\?range=14#history$/);
    await expect(range14Link).toHaveAttribute("aria-current", "page");

    await signOut(page);
  });
});

test.describe("AGAP Weather Monitoring - Route Guard & Role-Based Access Control", () => {
  test("redirects unauthenticated visitors to /login", async ({ page }) => {
    await page.goto("/dashboard/weather");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("redirects IT Staff to /unauthorized when navigating to /dashboard/weather", async ({ page }) => {
    await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");

    // Verify Weather link is not present in IT Staff header nav
    const header = page.locator("header");
    await expect(header.getByRole("link", { name: "Weather" })).toBeHidden();

    // Direct navigation is blocked
    await page.goto("/dashboard/weather");
    await expect(page).toHaveURL(/\/unauthorized$/);

    // Verify Back to dashboard link works
    await page.getByRole("link", { name: "Back to dashboard" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await signOut(page);
  });

  test("redirects Super Admin to /unauthorized when navigating to /dashboard/weather", async ({ page }) => {
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");

    // Verify Weather link is not present in Super Admin header nav
    const header = page.locator("header");
    await expect(header.getByRole("link", { name: "Weather" })).toBeHidden();

    // Direct navigation is blocked
    await page.goto("/dashboard/weather");
    await expect(page).toHaveURL(/\/unauthorized$/);

    // Verify Back to dashboard link works
    await page.getByRole("link", { name: "Back to dashboard" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await signOut(page);
  });
});
