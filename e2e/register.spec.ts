import { test, expect } from "@playwright/test";

test.describe("AGAP Registration Page - UI & Responsive", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/register");
  });

  test("displays brand panel on desktop viewport", async ({ page, isMobile }) => {
    test.skip(isMobile, "Desktop test only");
    const brandPanel = page.locator("aside");
    await expect(brandPanel).toBeVisible();
    await expect(brandPanel).toContainText("CDRRMO · Dasmariñas City");

    const mobileLogo = page.locator(".lg\\:hidden");
    await expect(mobileLogo).toBeHidden();
  });

  test("collapses brand panel and shows logo on mobile screens", async ({ page, isMobile }) => {
    if (!isMobile) {
      await page.setViewportSize({ width: 390, height: 844 });
    }
    const brandPanel = page.locator("aside");
    await expect(brandPanel).toBeHidden();

    const mobileLogo = page.locator(".lg\\:hidden");
    await expect(mobileLogo).toBeVisible();
  });
});

test.describe("AGAP Registration Page - Form Validations", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/register");
  });

  test("shows errors for empty fields upon submission", async ({ page }) => {
    const submitBtn = page.getByRole("button", { name: /submit request/i });
    await submitBtn.click();

    // Verify error messages
    await expect(page.getByText("Enter your full name.")).toBeVisible();
    await expect(page.getByText("Enter your email address.")).toBeVisible();
    await expect(page.getByText("Select a role.")).toBeVisible();
    await expect(page.getByText("Enter your employee ID.")).toBeVisible();
    await expect(page.getByText("Enter a password.")).toBeVisible();
    await expect(page.getByText("Re-enter your password.")).toBeVisible();
    await expect(page.getByText("Confirm this to continue.")).toBeVisible();
  });

  test("validates Employee ID pattern (must match CDRRMO-0000)", async ({ page }) => {
    await page.getByLabel("Full name").fill("Maria Santos");
    await page.getByLabel("Email address").fill("maria@cdrrmo.gov.ph");
    await page.getByLabel("Requested role").selectOption("cdrrmo");
    await page.getByLabel("Employee ID").fill("INVALID-123");
    await page.getByLabel("Password", { exact: true }).fill("SecurePassword123!");
    await page.getByLabel("Confirm password").fill("SecurePassword123!");
    await page.getByRole("checkbox").check();

    await page.getByRole("button", { name: /submit request/i }).click();

    await expect(page.getByText("Use the format CDRRMO-0000.")).toBeVisible();
  });

  test("validates password matching", async ({ page }) => {
    await page.getByLabel("Password", { exact: true }).fill("SecurePassword123!");
    await page.getByLabel("Confirm password").fill("MismatchedPassword123!");

    await page.getByRole("button", { name: /submit request/i }).click();

    await expect(page.getByText("Passwords do not match.")).toBeVisible();
  });

  test("toggles visibility for both password inputs", async ({ page }) => {
    const passwordInput = page.getByLabel("Password", { exact: true });
    const confirmInput = page.getByLabel("Confirm password");
    const toggleBtn = page.getByRole("button", { name: /Show password|Hide password/i });

    await expect(passwordInput).toHaveAttribute("type", "password");
    await expect(confirmInput).toHaveAttribute("type", "password");

    await toggleBtn.click();
    await expect(passwordInput).toHaveAttribute("type", "text");
    await expect(confirmInput).toHaveAttribute("type", "text");

    await toggleBtn.click();
    await expect(passwordInput).toHaveAttribute("type", "password");
    await expect(confirmInput).toHaveAttribute("type", "password");
  });

  test("restricts roles to only requestable roles (CDRRMO and IT Staff)", async ({ page }) => {
    const roleSelect = page.getByLabel("Requested role");
    const optionTexts = await roleSelect.locator("option").allInnerTexts();

    expect(optionTexts).toContain("CDRRMO Personnel");
    expect(optionTexts).toContain("IT Staff");
    expect(optionTexts).not.toContain("Super Administrator");
  });

  test("submits account request successfully and renders 'Request received' confirmation", async ({ page }) => {
    await page.getByLabel("Full name").fill("Juan Dela Cruz");
    await page.getByLabel("Email address").fill("juan.delacruz@cdrrmo.gov.ph");
    await page.getByLabel("Requested role").selectOption("cdrrmo");
    await page.getByLabel("Employee ID").fill("CDRRMO-1024");
    await page.getByLabel("Password", { exact: true }).fill("Pass@2026!");
    await page.getByLabel("Confirm password").fill("Pass@2026!");
    await page.getByRole("checkbox").check();

    await page.getByRole("button", { name: /submit request/i }).click();

    // Confirmation view assertions
    const confirmationHeading = page.getByRole("heading", { name: "Request received" });
    await expect(confirmationHeading).toBeVisible();
    await expect(page.getByText(/Your account request was sent to the System Administrator/i)).toBeVisible();

    // Link back to sign in
    const backBtn = page.getByRole("link", { name: /back to sign in/i });
    await expect(backBtn).toBeVisible();
    await expect(backBtn).toHaveAttribute("href", "/login");
  });
});
