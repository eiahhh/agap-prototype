import { test, expect, Page } from "@playwright/test";

// Helper to log in demo accounts
async function loginAs(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  // Wait for button to be enabled (not in Signing in… state from prior test)
  const signInBtn = page.getByRole("button", { name: "Sign in" });
  await expect(signInBtn).toBeEnabled();
  await signInBtn.click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 10000 });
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

test.describe("AGAP Review & Approval - Header Navigation & Route Access (RBAC)", () => {
  test("allows CDRRMO Officer to navigate to Reviews via header nav", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");

    const header = page.locator("header");
    const reviewsLink = header.getByRole("link", { name: "Reviews" });
    await expect(reviewsLink).toBeVisible();
    await reviewsLink.click();

    await expect(page).toHaveURL(/\/dashboard\/reviews$/);
    const main = page.locator("main");
    await expect(main.getByText("Review & approval", { exact: true })).toBeVisible();
    await expect(main.getByRole("heading", { name: "Notices awaiting approval" })).toBeVisible();

    await signOut(page);
  });

  test("allows CDRRMO Head to navigate to Reviews via header nav", async ({ page }) => {
    await loginAs(page, "head@cdrrmo.gov.ph", "Head@2026");

    const header = page.locator("header");
    await expect(header.getByRole("link", { name: "Reviews" })).toBeVisible();
    await header.getByRole("link", { name: "Reviews" }).click();

    await expect(page).toHaveURL(/\/dashboard\/reviews$/);
    await expect(page.locator("main").getByRole("heading", { name: "Notices awaiting approval" })).toBeVisible();

    await signOut(page);
  });

  test("redirects unauthenticated visitors to /login when visiting /dashboard/reviews", async ({ page }) => {
    // require_user() redirects to /login (without a redirect param)
    await page.goto("/dashboard/reviews");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "Sign in to AGAP" })).toBeVisible();
  });

  test("redirects IT Staff to /unauthorized when visiting /dashboard/reviews and hides header link", async ({ page }) => {
    await loginAs(page, "it@cdrrmo.gov.ph", "ItStaff@2026");

    const header = page.locator("header");
    await expect(header.getByRole("link", { name: "Reviews" })).toBeHidden();

    await page.goto("/dashboard/reviews");
    await expect(page).toHaveURL(/\/unauthorized$/);
    await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();

    await signOut(page);
  });

  test("redirects Super Admin to /unauthorized when visiting /dashboard/reviews and hides header link", async ({ page }) => {
    await loginAs(page, "admin@cdrrmo.gov.ph", "Admin@2026");

    const header = page.locator("header");
    await expect(header.getByRole("link", { name: "Reviews" })).toBeHidden();

    await page.goto("/dashboard/reviews");
    await expect(page).toHaveURL(/\/unauthorized$/);
    await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();

    await signOut(page);
  });
});

test.describe("AGAP Review & Approval - Page Shell, Risk Indicators & Queue Tabs", () => {
  test("displays page header, description, city risk link, and review queue tabs", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await page.goto("/dashboard/reviews");

    const main = page.locator("main");

    // Eyebrow, heading & description
    await expect(main.getByText("Review & approval", { exact: true })).toBeVisible();
    await expect(main.getByRole("heading", { name: "Notices awaiting approval" })).toBeVisible();
    await expect(
      main.getByText(
        "Every class suspension notice is checked by a second CDRRMO officer before it can be published. You can't approve your own."
      )
    ).toBeVisible();

    // City risk indicator and link to weather page
    await expect(main.getByText(/Current city risk/)).toBeVisible();
    const weatherLink = main.getByRole("link", { name: "Check the weather" });
    await expect(weatherLink).toBeVisible();
    await expect(weatherLink).toHaveAttribute("href", "/dashboard/weather");

    // Review queue tabs
    const tabNav = page.getByRole("navigation", { name: "Review queue" });
    await expect(tabNav).toBeVisible();

    // 1. Needs my review tab (default = no ?tab query)
    const toReviewTab = tabNav.getByRole("link", { name: /Needs my review/ });
    await expect(toReviewTab).toBeVisible();
    await expect(toReviewTab).toHaveAttribute("aria-current", "page");

    // 2. My submissions tab
    const mineTab = tabNav.getByRole("link", { name: /My submissions/ });
    await expect(mineTab).toBeVisible();
    await mineTab.click();
    await expect(page).toHaveURL(/\/dashboard\/reviews\?tab=mine$/);
    await expect(mineTab).toHaveAttribute("aria-current", "page");

    // 3. Approved tab
    const approvedTab = tabNav.getByRole("link", { name: /^Approved/ });
    await expect(approvedTab).toBeVisible();
    await approvedTab.click();
    await expect(page).toHaveURL(/\/dashboard\/reviews\?tab=approved$/);
    await expect(approvedTab).toHaveAttribute("aria-current", "page");

    // Return to default "Needs my review"
    await toReviewTab.click();
    await expect(page).toHaveURL(/\/dashboard\/reviews$/);
    await expect(toReviewTab).toHaveAttribute("aria-current", "page");

    await signOut(page);
  });
});

test.describe("AGAP Review & Approval - Two-Officer Constraint (Anti-Self-Approval)", () => {
  test("submitter cannot approve their own notice and sees peer-review message in My submissions", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");

    // Create a new draft notice
    const noticeTitle = `Peer Review Rule QA ${Date.now()}`;
    await page.goto("/dashboard/advisories/new?return_to=/dashboard/announcements");
    await page.getByLabel("Title").fill(noticeTitle);
    await page.getByLabel("Levels covered").selectOption("preschool_to_elementary");
    await page.getByLabel("Coverage").fill("Barangay San Agustin");
    await page.getByLabel("Message").fill("Classes are suspended due to heavy localized flooding along access roads.");
    await page.getByRole("button", { name: "Save advisory" }).click();
    await expect(page).toHaveURL(/\/dashboard\/announcements$/);

    // Submit for review
    const submitBtn = page.getByRole("button", { name: `Submit ${noticeTitle} for review` });
    await expect(submitBtn).toBeVisible();
    await submitBtn.click();
    await expect(page.getByText("Waiting for approval").first()).toBeVisible({ timeout: 7000 });

    // Check "My submissions" review queue tab
    await page.goto("/dashboard/reviews?tab=mine");
    const noticeCard = page.locator("li").filter({ hasText: noticeTitle });
    await expect(noticeCard).toBeVisible();

    // "In review" badge is visible
    await expect(noticeCard.getByText("In review")).toBeVisible();

    // Anti-self-approval: approval/change-request controls are absent for submitter
    await expect(noticeCard.getByText("Waiting for another officer to review it.")).toBeVisible();
    await expect(noticeCard.getByRole("button", { name: `Approve ${noticeTitle}` })).toHaveCount(0);
    await expect(noticeCard.getByRole("button", { name: `Request changes to ${noticeTitle}` })).toHaveCount(0);

    // "Needs my review" must NOT contain the submitter's own notice
    await page.goto("/dashboard/reviews");
    await expect(page.locator("main").getByText(noticeTitle)).toHaveCount(0);

    await signOut(page);
  });
});

test.describe("AGAP Review & Approval - Request Changes & Resubmission Workflow", () => {
  test("reviewer requests changes with required comment; submitter sees feedback and resubmits", async ({ page }) => {
    test.slow();
    // 1. Officer creates and submits notice
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    const changeNoticeTitle = `Changes Request QA ${Date.now()}`;
    await page.goto("/dashboard/advisories/new?return_to=/dashboard/announcements");
    await page.getByLabel("Title").fill(changeNoticeTitle);
    await page.getByLabel("Coverage").fill("District 2 Barangays");
    await page.getByLabel("Message").fill("Suspension of classes across all grade levels due to rising flood waters.");
    await page.getByRole("button", { name: "Save advisory" }).click();
    await expect(page).toHaveURL(/\/dashboard\/announcements$/);

    await page.getByRole("button", { name: `Submit ${changeNoticeTitle} for review` }).click();
    await expect(page.getByText("Waiting for approval").first()).toBeVisible({ timeout: 7000 });
    await signOut(page);

    // 2. Head reviews — tries to request changes without a comment first
    await loginAs(page, "head@cdrrmo.gov.ph", "Head@2026");
    await page.goto("/dashboard/reviews");

    const reviewCard = page.locator("li").filter({ hasText: changeNoticeTitle });
    await expect(reviewCard).toBeVisible();

    // Click "Request changes" without a comment — validation should fire
    const requestChangesBtn = reviewCard.getByRole("button", { name: `Request changes to ${changeNoticeTitle}` });
    await expect(requestChangesBtn).toBeVisible();
    await requestChangesBtn.click();

    // Alert with required-comment error appears
    const commentError = reviewCard.getByRole("alert");
    await expect(commentError).toBeVisible();
    await expect(commentError).toHaveText("Say what needs to change before sending it back.");

    // Now enter a valid comment and request changes
    const commentInput = reviewCard.getByLabel("Comment");
    await commentInput.fill("Please specify modular learning instructions and exact flood monitoring hours.");
    await requestChangesBtn.click();

    // Notice leaves "Needs my review" queue
    await expect(page.locator("main").getByText(changeNoticeTitle)).toHaveCount(0);
    await signOut(page);

    // 3. Officer views feedback and resubmits
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await page.goto("/dashboard/reviews?tab=mine");

    const submitterCard = page.locator("li").filter({ hasText: changeNoticeTitle });
    await expect(submitterCard).toBeVisible();

    // "Changes requested" review badge
    await expect(submitterCard.getByText("Changes requested")).toBeVisible();

    // Review log shows the reviewer's comment (component wraps in curly-quote spans)
    await expect(
      submitterCard.getByText(/Please specify modular learning instructions and exact flood monitoring hours\./)
    ).toBeVisible();

    // Resubmit button is present and labelled correctly
    const resubmitBtn = submitterCard.getByRole("button", { name: `Submit ${changeNoticeTitle} for review` });
    await expect(resubmitBtn).toBeVisible();
    await expect(resubmitBtn).toHaveText("Resubmit for review");
    await resubmitBtn.click();

    // Status updates back to "In review" and shows peer-review wait message
    await expect(submitterCard.getByText("In review")).toBeVisible({ timeout: 7000 });
    await expect(submitterCard.getByText("Waiting for another officer to review it.")).toBeVisible();

    await signOut(page);
  });
});

test.describe("AGAP Review & Approval - Approval & Publishing Lifecycle", () => {
  test("reviewer approves notice; approved notice can be published from the Approved tab", async ({ page }) => {
    test.slow();
    // 1. Officer creates and submits notice
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    const approveNoticeTitle = `Full Approval Lifecycle QA ${Date.now()}`;
    await page.goto("/dashboard/advisories/new?return_to=/dashboard/announcements");
    await page.getByLabel("Title").fill(approveNoticeTitle);
    await page.getByLabel("Coverage").fill("Citywide");
    await page.getByLabel("Message").fill("Class suspension for all levels due to typhoon signal no. 2.");
    await page.getByRole("button", { name: "Save advisory" }).click();
    await expect(page).toHaveURL(/\/dashboard\/announcements$/);

    await page.getByRole("button", { name: `Submit ${approveNoticeTitle} for review` }).click();
    await expect(page.getByText("Waiting for approval").first()).toBeVisible({ timeout: 7000 });
    await signOut(page);

    // 2. Head approves the notice (with optional comment)
    await loginAs(page, "head@cdrrmo.gov.ph", "Head@2026");
    await page.goto("/dashboard/reviews");

    const reviewCard = page.locator("li").filter({ hasText: approveNoticeTitle });
    await expect(reviewCard).toBeVisible();

    await reviewCard.getByLabel("Comment").fill("PAGASA signal verified. Approved for immediate broadcast.");
    const approveBtn = reviewCard.getByRole("button", { name: `Approve ${approveNoticeTitle}` });
    await approveBtn.click();

    // Notice moves to Approved tab
    await page.goto("/dashboard/reviews?tab=approved");
    const approvedCard = page.locator("li").filter({ hasText: approveNoticeTitle });
    await expect(approvedCard).toBeVisible();
    // "Approved" badge (contains ✓ icon prefix, so match the badge text via exact span)
    await expect(approvedCard.getByText(/✓Approved/)).toBeVisible();

    // Review log shows approval comment
    await expect(
      approvedCard.getByText(/PAGASA signal verified\. Approved for immediate broadcast\./)
    ).toBeVisible();
    // "Publish now" button is now accessible from the approved queue
    const publishBtn = approvedCard.getByRole("button", { name: `Publish ${approveNoticeTitle} now` });
    await expect(publishBtn).toBeVisible();
    await publishBtn.click();

    // Published notice is no longer in the approved pending queue
    await expect(page.locator("li").filter({ hasText: approveNoticeTitle })).toHaveCount(0);

    // Confirm on Announcements list that the notice is published
    await page.goto("/dashboard/announcements?tab=published");
    await expect(page.getByRole("heading", { name: approveNoticeTitle })).toBeVisible();

    await signOut(page);
  });
});

test.describe("AGAP Review & Approval - Edit Notice Resets Review State", () => {
  test("editing an approved draft notice resets review and requires re-submission", async ({ page }) => {
    test.slow();
    // 1. Officer creates and submits notice for review
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    const resetNoticeTitle = `Reset Review QA ${Date.now()}`;
    await page.goto("/dashboard/advisories/new?return_to=/dashboard/announcements");
    await page.getByLabel("Title").fill(resetNoticeTitle);
    await page.getByLabel("Levels covered").selectOption("preschool_to_high_school");
    await page.getByLabel("Coverage").fill("Paliparan I–III");
    await page.getByLabel("Message").fill("Initial advisory text for Paliparan cluster.");
    await page.getByRole("button", { name: "Save advisory" }).click();
    await expect(page).toHaveURL(/\/dashboard\/announcements$/);

    await page.getByRole("button", { name: `Submit ${resetNoticeTitle} for review` }).click();
    await expect(page.getByText("Waiting for approval").first()).toBeVisible({ timeout: 7000 });
    await signOut(page);

    // 2. Head approves the notice (stays in draft status, just gets review state)
    await loginAs(page, "head@cdrrmo.gov.ph", "Head@2026");
    await page.goto("/dashboard/reviews");
    await page.locator("li").filter({ hasText: resetNoticeTitle }).getByRole("button", { name: `Approve ${resetNoticeTitle}` }).click();
    await signOut(page);

    // 3. Officer sees the notice in "My submissions" with "Approved" status badge
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await page.goto("/dashboard/reviews?tab=mine");
    const mineCard = page.locator("li").filter({ hasText: resetNoticeTitle });
    await expect(mineCard).toBeVisible();
    // "Approved" badge contains ✓ icon (use regex to avoid matching review history text)
    await expect(mineCard.getByText(/✓Approved/)).toBeVisible();
    await signOut(page);

    // 4. Officer edits the notice from the Announcements page
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await page.goto("/dashboard/announcements");

    // The notice appears in "All" tab (or "Drafts" tab since status is still "draft")
    const noticeLink = page.getByRole("link", { name: resetNoticeTitle, exact: true });
    await expect(noticeLink).toBeVisible();
    await noticeLink.click();
    await expect(page).toHaveURL(/\/dashboard\/announcements\/[a-zA-Z0-9_-]+$/);

    // Click "Edit" link visible on draft notices
    await page.getByRole("link", { name: `Edit ${resetNoticeTitle}` }).click();
    await expect(page).toHaveURL(/\/dashboard\/advisories\/.*\/edit/);

    // Update the message content
    await page.getByLabel("Message").fill("Updated advisory text for Paliparan cluster.");
    await page.getByRole("button", { name: "Save changes" }).click();

    // 5. Verify the notice no longer appears in review tabs (review was reset)
    await page.goto("/dashboard/reviews?tab=mine");
    await expect(page.locator("li").filter({ hasText: resetNoticeTitle })).toHaveCount(0, { timeout: 10000 });
    await page.goto("/dashboard/reviews?tab=approved");
    await expect(page.locator("li").filter({ hasText: resetNoticeTitle })).toHaveCount(0);

    // 6. Verify the notice shows "Submit for review" button (needs re-submission)
    await page.goto("/dashboard/announcements");
    const noticeCard = page.locator("li").filter({ hasText: resetNoticeTitle });
    await expect(noticeCard).toBeVisible();
    await noticeCard.getByRole("button", { name: `Submit ${resetNoticeTitle} for review` }).click();
    await expect(page.getByText("Waiting for approval").first()).toBeVisible({ timeout: 7000 });

    // 7. Verify notice re-appears in "Mine" tab with "In review" status
    await page.goto("/dashboard/reviews?tab=mine");
    const mineCardAfterReset = page.locator("li").filter({ hasText: resetNoticeTitle });
    await expect(mineCardAfterReset).toBeVisible();
    // "In review" badge appears after re-submission
    await expect(mineCardAfterReset.getByText("In review")).toBeVisible({ timeout: 10000 });

    await signOut(page);
  });
});

test.describe("AGAP Review & Approval - Comment Validation & Character Limits", () => {
  test("reviewer must enter a comment when requesting changes", async ({ page }) => {
    // 1. Officer creates and submits notice
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    const validationTitle = `Comment Validation QA ${Date.now()}`;
    await page.goto("/dashboard/advisories/new?return_to=/dashboard/announcements");
    await page.getByLabel("Title").fill(validationTitle);
    await page.getByLabel("Levels covered").selectOption("preschool_to_high_school");
    await page.getByLabel("Coverage").fill("Zone Alpha");
    await page.getByLabel("Message").fill("Class suspension notice for Zone Alpha area.");
    await page.getByRole("button", { name: "Save advisory" }).click();
    await page.getByRole("button", { name: `Submit ${validationTitle} for review` }).click();
    await expect(page.getByText("Waiting for approval").first()).toBeVisible({ timeout: 7000 });
    await signOut(page);

    // 2. Head tries to request changes without comment
    await loginAs(page, "head@cdrrmo.gov.ph", "Head@2026");
    await page.goto("/dashboard/reviews");

    const reviewCard = page.locator("li").filter({ hasText: validationTitle });
    await expect(reviewCard).toBeVisible();

    // Click "Request changes" button
    const requestChangesBtn = reviewCard.getByRole("button", { name: `Request changes to ${validationTitle}` });
    await requestChangesBtn.click();

    // Verify error message appears
    const errorAlert = reviewCard.getByRole("alert");
    await expect(errorAlert).toBeVisible();
    await expect(errorAlert).toHaveText("Say what needs to change before sending it back.");

    // Cancel by navigating away
    await signOut(page);
  });

  test("comment is optional when approving a notice", async ({ page }) => {
    // 1. Officer creates and submits notice
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    const commentTestTitle = `Comment Optional QA ${Date.now()}`;
    await page.goto("/dashboard/advisories/new?return_to=/dashboard/announcements");
    await page.getByLabel("Title").fill(commentTestTitle);
    await page.getByLabel("Levels covered").selectOption("preschool_to_high_school");
    await page.getByLabel("Coverage").fill("Zone Gamma");
    await page.getByLabel("Message").fill("Suspension in Zone Gamma due to flooding.");
    await page.getByRole("button", { name: "Save advisory" }).click();
    await page.getByRole("button", { name: `Submit ${commentTestTitle} for review` }).click();
    await expect(page.getByText("Waiting for approval").first()).toBeVisible({ timeout: 7000 });
    await signOut(page);

    // 2. Head approves WITHOUT entering a comment
    await loginAs(page, "head@cdrrmo.gov.ph", "Head@2026");
    await page.goto("/dashboard/reviews");

    const reviewCard = page.locator("li").filter({ hasText: commentTestTitle });
    await expect(reviewCard).toBeVisible();

    // Click approve without entering a comment
    const approveBtn = reviewCard.getByRole("button", { name: `Approve ${commentTestTitle}` });
    await approveBtn.click();

    // Notice should move to Approved tab
    await page.goto("/dashboard/reviews?tab=approved");
    const approvedCard = page.locator("li").filter({ hasText: commentTestTitle });
    await expect(approvedCard).toBeVisible();

    await signOut(page);
  });
});

test.describe("AGAP Review & Approval - Review Log History", () => {
  test("displays review history with reviewer actions", async ({ page }) => {
    // 1. Create and submit a notice
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    const historyTitle = `Review History QA ${Date.now()}`;
    await page.goto("/dashboard/advisories/new?return_to=/dashboard/announcements");
    await page.getByLabel("Title").fill(historyTitle);
    await page.getByLabel("Levels covered").selectOption("preschool_to_high_school");
    await page.getByLabel("Coverage").fill("History Test Area");
    await page.getByLabel("Message").fill("Testing review history display.");
    await page.getByRole("button", { name: "Save advisory" }).click();

    await page.getByRole("button", { name: `Submit ${historyTitle} for review` }).click();
    await expect(page.getByText("Waiting for approval").first()).toBeVisible({ timeout: 7000 });
    await signOut(page);

    // 2. Head approves with a comment
    await loginAs(page, "head@cdrrmo.gov.ph", "Head@2026");
    await page.goto("/dashboard/reviews");

    const reviewCard = page.locator("li").filter({ hasText: historyTitle });
    await reviewCard.getByLabel("Comment").fill("Historical record test approved.");
    await reviewCard.getByRole("button", { name: `Approve ${historyTitle}` }).click();
    await signOut(page);

    // 3. Verify history appears in My submissions
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");
    await page.goto("/dashboard/reviews?tab=mine");

    const mineCard = page.locator("li").filter({ hasText: historyTitle });
    await expect(mineCard).toBeVisible();

    // Check that review history section exists
    const historyList = mineCard.getByRole("list", { name: /Review history/ });
    await expect(historyList).toBeVisible();

    // Verify submitter action appears in history
    await expect(mineCard.getByText("Submitted for review")).toBeVisible();

    // Verify approver comment appears in review history
    await expect(mineCard.getByText("Historical record test approved.")).toBeVisible();

    await signOut(page);
  });
});

test.describe("AGAP Review & Approval - Header Navigation Integration", () => {
  test("can navigate between Dashboard, Reviews, Weather, and Announcements pages", async ({ page }) => {
    await loginAs(page, "cdrrmo@cdrrmo.gov.ph", "Cdrrmo@2026");

    const header = page.locator("header");

    // Start at Dashboard
    await expect(page).toHaveURL(/\/dashboard$/);

    // Navigate to Reviews
    await header.getByRole("link", { name: "Reviews" }).click();
    await expect(page).toHaveURL(/\/dashboard\/reviews$/);

    // Navigate to Weather
    await header.getByRole("link", { name: "Weather" }).click();
    await expect(page).toHaveURL(/\/dashboard\/weather$/);

    // Navigate to Announcements
    await header.getByRole("link", { name: "Announcements" }).click();
    await expect(page).toHaveURL(/\/dashboard\/announcements$/);

    // Navigate back to Dashboard via logo
    await header.getByLabel("AGAP dashboard home").click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await signOut(page);
  });
});