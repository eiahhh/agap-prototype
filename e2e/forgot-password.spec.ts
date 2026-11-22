import { test, expect } from "@playwright/test";

test.describe("AGAP Forgot Password Page - UI & Responsive", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/forgot-password");
  });

  test("displays brand panel and marketing details on desktop viewport", async ({ page, isMobile }) => {
    test.skip(isMobile, "Desktop test only");

    const brandPanel = page.locator("aside");
    await expect(brandPanel).toBeVisible();
    await expect(brandPanel).toContainText("CDRRMO · Dasmariñas City");
    await expect(brandPanel).toContainText("Verified information for faster, calmer decisions.");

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

test.describe("AGAP Forgot Password Page - Form Validations", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/forgot-password");
  });

  test("shows errors when submitting empty form and marks fields invalid", async ({ page }) => {
    const submitBtn = page.getByRole("button", { name: /request reset/i });
    await submitBtn.click();

    // Verify error messages
    const emailError = page.getByText("Enter your email address.");
    const employeeIdError = page.getByText("Enter your employee ID.");
    await expect(emailError).toBeVisible();
    await expect(employeeIdError).toBeVisible();

    // Verify accessibility attributes
    const emailInput = page.getByLabel("Email address");
    const employeeIdInput = page.getByLabel("Employee ID");
    await expect(emailInput).toHaveAttribute("aria-invalid", "true");
    await expect(employeeIdInput).toHaveAttribute("aria-invalid", "true");
  });

  test("validates invalid email format", async ({ page }) => {
    await page.getByLabel("Email address").fill("invalid-email-format");
    await page.getByLabel("Employee ID").fill("CDRRMO-1234");

    await page.getByRole("button", { name: /request reset/i }).click();

    await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  });

  test("validates Employee ID pattern (must match CDRRMO-0000)", async ({ page }) => {
    await page.getByLabel("Email address").fill("officer@cdrrmo.gov.ph");
    await page.getByLabel("Employee ID").fill("12345");

    await page.getByRole("button", { name: /request reset/i }).click();

    await expect(page.getByText("Use the format CDRRMO-0000.")).toBeVisible();
  });

  test("preserves typed email value when Employee ID has an error", async ({ page }) => {
    await page.getByLabel("Email address").fill("officer@cdrrmo.gov.ph");
    await page.getByLabel("Employee ID").fill("WRONG-FORMAT");

    await page.getByRole("button", { name: /request reset/i }).click();

    await expect(page.getByText("Use the format CDRRMO-0000.")).toBeVisible();
    await expect(page.getByLabel("Email address")).toHaveValue("officer@cdrrmo.gov.ph");
  });

  test("navigates back to sign in page via 'Back to sign in' link", async ({ page }) => {
    const backLink = page.getByRole("link", { name: /back to sign in/i });
    await expect(backLink).toHaveAttribute("href", "/login");
    await backLink.click();

    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe("AGAP Forgot Password Page - Submission & Confirmation", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/forgot-password");
  });

  test("submits valid reset request and displays 'Request received' confirmation", async ({ page }) => {
    await page.getByLabel("Email address").fill("ana.cruz@cdrrmo.gov.ph");
    await page.getByLabel("Employee ID").fill("CDRRMO-0456");

    const submitBtn = page.getByRole("button", { name: /request reset/i });
    await submitBtn.click();

    // Verify confirmation view rendered
    const confirmationHeading = page.getByRole("heading", { name: "Request received" });
    await expect(confirmationHeading).toBeVisible();
    await expect(page.getByText(/Your password reset request was sent to IT Staff/i)).toBeVisible();

    // Verify 'Back to sign in' button on confirmation view
    const backToSignIn = page.getByRole("link", { name: /back to sign in/i });
    await expect(backToSignIn).toBeVisible();
    await expect(backToSignIn).toHaveAttribute("href", "/login");
    await backToSignIn.click();

    await expect(page).toHaveURL(/\/login$/);
  });
});
