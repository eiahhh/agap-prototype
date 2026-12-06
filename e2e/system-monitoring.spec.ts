import { test, expect, type Page } from "@playwright/test";

async function loginAs(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

async function signOut(page: Page) {
  const signOutBtn = page.getByRole("button", { name: "Sign out" });
  if (!(await signOutBtn.isVisible().catch(() => false))) {
    await page.goto("/dashboard");
  }
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
}

test.describe("AGAP System Monitoring - Header Nav & Route Access (RBAC)", () => {
  test("allows IT Staff to open System monitoring from header nav and IT dashboard Quick links", async ({ page }) => {
    await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");

    // Header Monitoring link works
    const monitoringHeaderLink = page.locator("header").getByRole("link", { name: "Monitoring", exact: true });
    await expect(monitoringHeaderLink).toBeVisible();
    await monitoringHeaderLink.click();
    await expect(page).toHaveURL(/\/dashboard\/monitoring$/, { timeout: 15000 });

    const main = page.locator("main");
    await expect(main.getByRole("heading", { level: 1, name: "System monitoring" })).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole("main").getByText("Technical operations")).toBeVisible();
    await expect(main.getByText("Live status of every service AGAP depends on.")).toBeVisible();
    await expect(main.getByText("Refreshes every minute")).toBeVisible();
    await expect(main.getByRole("button", { name: "Run health check" })).toBeVisible();

    // IT Staff dashboard Quick links -> "System Monitoring" navigates to /dashboard/monitoring
    await page.locator("header").getByRole("link", { name: "Dashboard", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15000 });
    const quickLinks = main.locator("section[aria-labelledby='quick-links-heading']");
    await quickLinks.getByRole("link", { name: "System Monitoring" }).click();
    await expect(page).toHaveURL(/\/dashboard\/monitoring$/, { timeout: 15000 });
    await expect(main.getByRole("heading", { level: 1, name: "System monitoring" })).toBeVisible({ timeout: 15000 });

    await signOut(page);
  });

  test("allows Super Admin with system.health permission to access /dashboard/monitoring directly", async ({ page }) => {
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");

    const monitoringHeaderLink = page.locator("header").getByRole("link", { name: "Monitoring", exact: true });
    await expect(monitoringHeaderLink).toBeVisible();
    await expect(monitoringHeaderLink).toHaveAttribute("href", "/dashboard/monitoring");

    await page.goto("/dashboard/monitoring");
    await expect(page).toHaveURL(/\/dashboard\/monitoring$/, { timeout: 15000 });
    await expect(page.locator("main").getByRole("heading", { level: 1, name: "System monitoring" })).toBeVisible({
      timeout: 15000,
    });

    await signOut(page);
  });

  test("navigates Super Admin via Monitoring header link (KNOWN DEFECT on mobile: non-wrapping nav overflow)", async ({
    page,
  }, testInfo) => {
    test.fail(
      testInfo.project.name === "mobile-chrome",
      "KNOWN DEFECT: app/dashboard/layout.tsx <ul> lacks flex-wrap so Super Admin's 9-item header overflows 393px viewports and overlaps clicks",
    );

    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");

    const monitoringHeaderLink = page.locator("header").getByRole("link", { name: "Monitoring", exact: true });
    await expect(monitoringHeaderLink).toBeVisible();
    await monitoringHeaderLink.click({ timeout: 5000 });
    await expect(page).toHaveURL(/\/dashboard\/monitoring$/, { timeout: 15000 });
    await expect(page.locator("main").getByRole("heading", { level: 1, name: "System monitoring" })).toBeVisible({
      timeout: 15000,
    });
  });

  test("redirects unauthenticated visitors to /login and CDRRMO Officer to /unauthorized", async ({ page }) => {
    // 1. Unauthenticated -> /login
    await page.goto("/dashboard/monitoring");
    await expect(page).toHaveURL(/\/login$/);

    // 2. CDRRMO Officer -> /unauthorized & hidden header link
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await expect(page.locator("header").getByRole("link", { name: "Monitoring", exact: true })).toBeHidden();

    await page.goto("/dashboard/monitoring");
    await expect(page).toHaveURL(/\/unauthorized$/);
    await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();

    await signOut(page);
  });
});

test.describe("AGAP System Monitoring - Stats, Core Services Table, Charts & Health Check", () => {
  test("displays monitoring summary cards, 5 core services with uptime & latency, and 24h trend charts", async ({
    page,
  }) => {
    await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");

    // Visit Weather first so Response_timer + proxy have completed >= 1 recorded load
    await page.locator("header").getByRole("link", { name: "Weather" }).click();
    await expect(page).toHaveURL(/\/dashboard\/weather/, { timeout: 15000 });

    await page.locator("header").getByRole("link", { name: "Monitoring", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard\/monitoring$/, { timeout: 15000 });

    const main = page.locator("main");

    // 1. Monitoring summary stats
    const statsSection = main.locator("section[aria-labelledby='monitoring-stats-heading']");
    await expect(statsSection).toBeVisible({ timeout: 15000 });

    const availabilityVal = await statsSection
      .locator("dt", { hasText: "Availability" })
      .locator("xpath=following-sibling::dd[1]")
      .textContent();
    expect(availabilityVal?.trim()).toMatch(/^\d+(\.\d+)?%$/);
    await expect(statsSection.getByText("Since the server started · target 99.9%")).toBeVisible();

    const healthyVal = await statsSection
      .locator("dt", { hasText: "Services healthy" })
      .locator("xpath=following-sibling::dd[1]")
      .textContent();
    expect(healthyVal?.trim()).toMatch(/^[0-5]\/5$/);
    await expect(statsSection.getByText(/^Last check /)).toBeVisible();

    const avgRespVal = await statsSection
      .locator("dt", { hasText: "Avg response" })
      .locator("xpath=following-sibling::dd[1]")
      .textContent();
    expect(avgRespVal?.trim()).toMatch(/^(\d+ ms|—)$/);

    const warningsVal = await statsSection
      .locator("dt", { hasText: "Open warnings" })
      .locator("xpath=following-sibling::dd[1]")
      .textContent();
    expect(warningsVal?.trim()).toMatch(/^\d+$/);

    // 2. Core services table
    const servicesSection = main.locator("section[aria-labelledby='core-services-heading']");
    await expect(servicesSection).toBeVisible();
    await expect(servicesSection.getByRole("heading", { name: "Core services" })).toBeVisible();

    const table = servicesSection.getByRole("table");
    for (const col of ["Service", "Status", "Latency", "Uptime"]) {
      await expect(table.getByRole("columnheader", { name: col })).toBeVisible();
    }

    const expectedServices = [
      { name: "Web server", desc: /Public and staff portal/ },
      { name: "Database", desc: /Primary records store · \d+ records readable/ },
      { name: "SMS notification service", desc: /Advisory text blasts/ },
      { name: "Authentication", desc: /Sign-in and sessions · Sessions sign and verify/ },
      { name: "Weather data service", desc: /PAGASA sample feed connector · \d+ stations reporting/ },
    ];

    for (const svc of expectedServices) {
      const row = table.getByRole("rowheader", { name: new RegExp(svc.name) }).locator("xpath=ancestor::tr[1]");
      await expect(row).toBeVisible();
      await expect(row).toContainText(svc.desc);
      await expect(row).toContainText(/^(?=.*(Operational|Degraded|Down))(?=.*(\d+ ms|<1 ms|—))(?=.*\d+(\.\d+)?%)/s);
    }

    // 3. 24-hour Response time & Error rate charts (summary + accessible tables)
    const responseChart = main.locator("section[aria-labelledby='response-time-heading']");
    await expect(responseChart).toBeVisible();
    await expect(responseChart.getByRole("heading", { name: "Response time" })).toBeVisible();
    await expect(responseChart.getByText(/^Avg \d+ ms$/)).toBeVisible();
    await expect(responseChart.getByText("24h ago")).toBeVisible();
    await expect(responseChart.getByText("Now")).toBeVisible();
    await expect(responseChart.locator("table")).toContainText("Response time by hour");

    const errorChart = main.locator("section[aria-labelledby='error-rate-heading']");
    await expect(errorChart).toBeVisible();
    await expect(errorChart.getByRole("heading", { name: "Error rate" })).toBeVisible();
    await expect(errorChart.getByText(/^\d+\.\d+% of \d+ page loads?$/)).toBeVisible();
    await expect(errorChart.locator("table")).toContainText("Error rate by hour");

    await signOut(page);
  });

  test("re-runs live service probes when clicking Run health check and updates telemetry", async ({ page }) => {
    await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");

    await page.goto("/dashboard/monitoring");
    const main = page.locator("main");
    const errorChart = main.locator("section[aria-labelledby='error-rate-heading']");
    await expect(errorChart).toBeVisible({ timeout: 15000 });

    const beforeText = await errorChart.getByText(/of \d+ page loads?/).textContent();
    const beforeLoads = Number(beforeText?.match(/of (\d+) page/)?.[1] ?? "0");

    // Navigate to Dashboard to trigger another real proxied page load, then return and run health check
    await page.locator("header").getByRole("link", { name: "Dashboard", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15000 });
    await page.locator("header").getByRole("link", { name: "Monitoring", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard\/monitoring$/, { timeout: 15000 });

    const runCheckBtn = main.getByRole("button", { name: "Run health check" });
    await expect(runCheckBtn).toBeEnabled({ timeout: 15000 });
    await runCheckBtn.click();
    await expect(main.getByRole("button", { name: "Run health check" })).toBeEnabled({ timeout: 15000 });

    const statsSection = main.locator("section[aria-labelledby='monitoring-stats-heading']");
    await expect(statsSection.locator("dt", { hasText: "Services healthy" }).locator("xpath=following-sibling::dd[1]")).toHaveText(
      /^[0-5]\/5$/,
    );

    const afterText = await errorChart.getByText(/of \d+ page loads?/).textContent();
    const afterLoads = Number(afterText?.match(/of (\d+) page/)?.[1] ?? "0");
    expect(afterLoads).toBeGreaterThanOrEqual(beforeLoads);

    await signOut(page);
  });
});
