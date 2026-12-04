# 📋 AGAP Automated QA Execution Report

**Generated on:** `2026-12-04T02:31:14.000Z`  
**Application:** AGAP (Alert & Guidance Portal - CDRRMO Dasmariñas City)  
**Environment:** Next.js Local Dev Server (`http://localhost:3000`)  

---

## 1. Executive Summary

| Total Tracked | Passed | Failed (Defects Found) | Skipped | Pass Rate |
| :---: | :---: | :---: | :---: | :---: |
| **192** | **189** | **0** | **3** | **98.4%** |

> **+10 E2E tests added** for the `super-admin-dashboard` branch (5 scenarios × 2 browsers in `e2e/super-admin-dashboard.spec.ts`), plus updates in `e2e/dashboard-roles.spec.ts` and `e2e/records.spec.ts` for Super Admin's new `Records` access and read-only view.  
> **This run verification:** 10/10 Playwright tests passed in `e2e/super-admin-dashboard.spec.ts`, 22/22 passed in `e2e/records.spec.ts` + `e2e/dashboard-roles.spec.ts`, and 54/54 Vitest unit tests passed (`admin_dashboard`, `system_activity`, `dashboard_role_view`, `records_export`, `records_page`).

---

## 2. Test Execution Matrix

### 🛡️ Super Admin Dashboard (new — `super-admin-dashboard` branch, verified this run)

| Status | Project / Browser | Test Scenario | Duration |
| :---: | :--- | :--- | :---: |
| ✅ PASS | chromium | displays Portal at a glance summary cards, Quick links, Recent requests and Recent activity for Super Admin | Verified (10/10) |
| ✅ PASS | chromium | does not render Super Admin widgets for CDRRMO Officer or IT Staff | Verified (10/10) |
| ✅ PASS | chromium | renders working Account requests and Records links plus disabled Coming soon placeholders | Verified (10/10) |
| ✅ PASS | chromium | reflects newly submitted account request as Pending and updates to Approved with activity log entry | Verified (10/10) |
| ✅ PASS | chromium | tracks password reset requests and sign-in/sign-out events in summary and activity feed | Verified (10/10) |
| ✅ PASS | mobile-chrome | displays Portal at a glance summary cards, Quick links, Recent requests and Recent activity for Super Admin | Verified (10/10) |
| ✅ PASS | mobile-chrome | does not render Super Admin widgets for CDRRMO Officer or IT Staff | Verified (10/10) |
| ✅ PASS | mobile-chrome | renders working Account requests and Records links plus disabled Coming soon placeholders | Verified (10/10) |
| ✅ PASS | mobile-chrome | reflects newly submitted account request as Pending and updates to Approved with activity log entry | Verified (10/10) |
| ✅ PASS | mobile-chrome | tracks password reset requests and sign-in/sign-out events in summary and activity feed | Verified (10/10) |

### 📚 Historical Records Page (`historical-records-page` + `super-admin-dashboard` updates, verified this run)

| Status | Project / Browser | Test Scenario | Duration |
| :---: | :--- | :--- | :---: |
| ✅ PASS | chromium | allows CDRRMO personnel (Officer and Head) to navigate to Records via header nav | Verified (22/22) |
| ✅ PASS | chromium | redirects unauthenticated visitors to /login for /dashboard/records and /dashboard/records/export | Verified (22/22) |
| ✅ PASS | chromium | redirects IT Staff to /unauthorized when visiting /dashboard/records and hides header link | Verified (22/22) |
| ✅ PASS | chromium | allows Super Admin to view /dashboard/records without notice links and download CSV | Verified (22/22) |
| ✅ PASS | chromium | displays view tabs, summary metrics, charts, and historical records table with deep links | Verified (22/22) |
| ✅ PASS | chromium | filters records by search query, level, outcome, date range, and clears filters | Verified (22/22) |
| ✅ PASS | chromium | downloads full and filtered historical records as UTF-8 BOM CSV | Verified (22/22) |
| ✅ PASS | chromium | switches to Activity log tab, filters by action, paginates if multi-page, and opens linked notice | Verified (22/22) |
| ✅ PASS | mobile-chrome | allows CDRRMO personnel (Officer and Head) to navigate to Records via header nav | Verified (22/22) |
| ✅ PASS | mobile-chrome | redirects unauthenticated visitors to /login for /dashboard/records and /dashboard/records/export | Verified (22/22) |
| ✅ PASS | mobile-chrome | redirects IT Staff to /unauthorized when visiting /dashboard/records and hides header link | Verified (22/22) |
| ✅ PASS | mobile-chrome | allows Super Admin to view /dashboard/records without notice links and download CSV | Verified (22/22) |
| ✅ PASS | mobile-chrome | displays view tabs, summary metrics, charts, and historical records table with deep links | Verified (22/22) |
| ✅ PASS | mobile-chrome | filters records by search query, level, outcome, date range, and clears filters | Verified (22/22) |
| ✅ PASS | mobile-chrome | downloads full and filtered historical records as UTF-8 BOM CSV | Verified (22/22) |
| ✅ PASS | mobile-chrome | switches to Activity log tab, filters by action, paginates if multi-page, and opens linked notice | Verified (22/22) |

### 🔔 Notifications Page (`notifications-page` branch — prior run)

| Status | Project / Browser | Test Scenario | Duration |
| :---: | :--- | :--- | :---: |
| ✅ PASS | chromium | allows CDRRMO personnel (Officer and Head) to navigate to Notifications via header nav and inbox widget | ~16s |
| ✅ PASS | chromium | redirects unauthenticated visitors to /login when visiting /dashboard/notifications | ~2s |
| ✅ PASS | chromium | redirects IT Staff to /unauthorized when visiting /dashboard/notifications and hides header link | ~8s |
| ✅ PASS | chromium | redirects Super Admin to /unauthorized when visiting /dashboard/notifications and hides header link | ~7s |
| ✅ PASS | chromium | displays page header, description, day groupings, and filters by type chips | ~22s |
| ✅ PASS | chromium | toggles read/unread state on individual notifications and marks all as read | ~19s |
| ✅ PASS | chromium | clears individual notifications, views cleared list, and restores them | ~16s |
| ✅ PASS | chromium | clicking Open on a notification navigates to the associated page | ~18s |
| ✅ PASS | chromium | marking notifications read by one officer does not affect another officer's unread state | ~18s |
| ✅ PASS | chromium | mutes notification type, verifies Muted tag and exclusion from unread counts, then unmutes | ~19s |
| ✅ PASS | mobile-chrome | allows CDRRMO personnel (Officer and Head) to navigate to Notifications via header nav and inbox widget | ~11s |
| ✅ PASS | mobile-chrome | redirects unauthenticated visitors to /login when visiting /dashboard/notifications | ~6s |
| ✅ PASS | mobile-chrome | redirects IT Staff to /unauthorized when visiting /dashboard/notifications and hides header link | ~8s |
| ✅ PASS | mobile-chrome | redirects Super Admin to /unauthorized when visiting /dashboard/notifications and hides header link | ~6s |
| ✅ PASS | mobile-chrome | displays page header, description, day groupings, and filters by type chips | ~21s |
| ✅ PASS | mobile-chrome | toggles read/unread state on individual notifications and marks all as read | ~17s |
| ✅ PASS | mobile-chrome | clears individual notifications, views cleared list, and restores them | ~15s |
| ✅ PASS | mobile-chrome | clicking Open on a notification navigates to the associated page | ~3s |
| ✅ PASS | mobile-chrome | marking notifications read by one officer does not affect another officer's unread state | ~12s |
| ✅ PASS | mobile-chrome | mutes notification type, verifies Muted tag and exclusion from unread counts, then unmutes | ~19s |

### ✅ Prior Branches (unchanged — all pass)

| Status | Project / Browser | Test Scenario | Duration |
| :---: | :--- | :--- | :---: |
| ✅ PASS | chromium | unauthenticated visitor navigating to /dashboard/requests is redirected to /login | 0.59s |
| ✅ PASS | mobile-chrome | unauthenticated visitor navigating to /dashboard/requests is redirected to /login | 0.56s |
| ✅ PASS | chromium | non-super-admin user (CDRRMO) is redirected from /dashboard/requests to /unauthorized | 2.49s |
| ✅ PASS | mobile-chrome | non-super-admin user (CDRRMO) is redirected from /dashboard/requests to /unauthorized | 1.52s |
| ✅ PASS | chromium | non-super-admin user (IT Staff) is redirected from /dashboard/requests to /unauthorized | 1.41s |
| ✅ PASS | mobile-chrome | non-super-admin user (IT Staff) is redirected from /dashboard/requests to /unauthorized | 1.54s |
| ✅ PASS | chromium | super admin sees 'Review account requests' link and can access /dashboard/requests | 1.25s |
| ✅ PASS | mobile-chrome | super admin sees 'Review account requests' link and can access /dashboard/requests | 1.26s |
| ✅ PASS | chromium | displays page header, description, and 'Back to dashboard' link | 1.58s |
| ✅ PASS | mobile-chrome | displays page header, description, and 'Back to dashboard' link | 1.43s |
| ✅ PASS | chromium | submits an account request via /register and Super Admin approves it | 2.56s |
| ✅ PASS | mobile-chrome | submits an account request via /register and Super Admin approves it | 1.55s |
| ✅ PASS | chromium | submits an account request via /register and Super Admin rejects it | 2.07s |
| ✅ PASS | mobile-chrome | submits an account request via /register and Super Admin rejects it | 1.78s |
| ✅ PASS | chromium | allows CDRRMO personnel to navigate to Announcements via header nav | 1.45s |
| ✅ PASS | mobile-chrome | allows CDRRMO personnel to navigate to Announcements via header nav | 1.14s |
| ✅ PASS | chromium | filters notices by status tabs and search queries | 3.44s |
| ✅ PASS | mobile-chrome | filters notices by status tabs and search queries | 3.78s |
| ✅ PASS | chromium | creates new notice with return_to and views notice details | 3.15s |
| ✅ PASS | mobile-chrome | creates new notice with return_to and views notice details | 2.85s |
| ✅ PASS | chromium | publishes a pending notice, updates published notice with revisions, and archives/restores it | 4.79s |
| ✅ PASS | mobile-chrome | publishes a pending notice, updates published notice with revisions, and archives/restores it | 4.86s |
| ✅ PASS | chromium | redirects unauthenticated visitors to /login | 0.53s |
| ✅ PASS | mobile-chrome | redirects unauthenticated visitors to /login | 0.53s |
| ✅ PASS | chromium | redirects IT Staff to /unauthorized when navigating to /dashboard/announcements | 1.36s |
| ✅ PASS | mobile-chrome | redirects IT Staff to /unauthorized when navigating to /dashboard/announcements | 1.31s |
| ✅ PASS | chromium | redirects Super Admin to /unauthorized when navigating to /dashboard/announcements | 1.11s |
| ✅ PASS | mobile-chrome | redirects Super Admin to /unauthorized when navigating to /dashboard/announcements | 1.38s |
| ✅ PASS | chromium | displays live weather metrics, city risk level, PAGASA warnings, forecast, and flood-prone barangays | 1.28s |
| ✅ PASS | mobile-chrome | displays live weather metrics, city risk level, PAGASA warnings, forecast, and flood-prone barangays | 1.12s |
| ✅ PASS | chromium | validates required fields, creates a new draft advisory, and saves edits | 1.91s |
| ✅ PASS | mobile-chrome | validates required fields, creates a new draft advisory, and saves edits | 3.02s |
| ✅ PASS | chromium | publishes an advisory and verifies tracker status and notification update | 1.48s |
| ✅ PASS | mobile-chrome | publishes an advisory and verifies tracker status and notification update | 2.19s |
| ✅ PASS | chromium | cancels an advisory and moves it to tracker with cancelled status | 2.20s |
| ✅ PASS | mobile-chrome | cancels an advisory and moves it to tracker with cancelled status | 2.81s |
| ✅ PASS | chromium | displays notifications list and allows marking notifications as read | 1.08s |
| ✅ PASS | mobile-chrome | displays notifications list and allows marking notifications as read | 1.33s |
| ✅ PASS | chromium | redirects unauthenticated users to login when visiting advisory creation | 0.45s |
| ✅ PASS | mobile-chrome | redirects unauthenticated users to login when visiting advisory creation | 0.50s |
| ✅ PASS | chromium | redirects IT staff to unauthorized page when visiting advisory creation | 1.06s |
| ✅ PASS | mobile-chrome | redirects IT staff to unauthorized page when visiting advisory creation | 1.50s |
| ✅ PASS | chromium | redirects super admin to unauthorized page when visiting advisory creation | 1.22s |
| ✅ PASS | mobile-chrome | redirects super admin to unauthorized page when visiting advisory creation | 1.31s |
| ✅ PASS | chromium | renders personnel header, greeting, and coming soon placeholder | 0.96s |
| ✅ PASS | mobile-chrome | renders personnel header, greeting, and coming soon placeholder | 1.17s |
| ✅ PASS | chromium | renders IT staff header, greeting, and maintenance placeholder | 0.79s |
| ✅ PASS | mobile-chrome | renders IT staff header, greeting, and maintenance placeholder | 1.14s |
| ✅ PASS | chromium | renders Super Admin header, pending requests card, and navigation links | 1.72s |
| ✅ PASS | mobile-chrome | renders Super Admin header, pending requests card, and navigation links | 1.65s |
| ✅ PASS | chromium | displays brand panel and marketing details on desktop viewport | 0.64s |
| ⚪ SKIP | mobile-chrome | displays brand panel and marketing details on desktop viewport | 0.52s |
| ✅ PASS | chromium | collapses brand panel and shows logo on mobile screens | 0.56s |
| ✅ PASS | mobile-chrome | collapses brand panel and shows logo on mobile screens | 0.53s |
| ✅ PASS | chromium | shows errors when submitting empty form and marks fields invalid | 0.59s |
| ✅ PASS | mobile-chrome | shows errors when submitting empty form and marks fields invalid | 0.73s |
| ✅ PASS | chromium | validates invalid email format | 0.68s |
| ✅ PASS | mobile-chrome | validates invalid email format | 0.61s |
| ✅ PASS | chromium | validates Employee ID pattern (must match CDRRMO-0000) | 0.65s |
| ✅ PASS | mobile-chrome | validates Employee ID pattern (must match CDRRMO-0000) | 0.65s |
| ✅ PASS | chromium | preserves typed email value when Employee ID has an error | 0.65s |
| ✅ PASS | mobile-chrome | preserves typed email value when Employee ID has an error | 0.64s |
| ✅ PASS | chromium | navigates back to sign in page via 'Back to sign in' link | 0.62s |
| ✅ PASS | mobile-chrome | navigates back to sign in page via 'Back to sign in' link | 0.68s |
| ✅ PASS | chromium | submits valid reset request and displays 'Request received' confirmation | 0.76s |
| ✅ PASS | mobile-chrome | submits valid reset request and displays 'Request received' confirmation | 0.73s |
| ✅ PASS | chromium | visiting '/' redirects to '/login' | 0.50s |
| ✅ PASS | mobile-chrome | visiting '/' redirects to '/login' | 0.49s |
| ✅ PASS | chromium | displays brand panel and marketing details on desktop viewport | 0.49s |
| ⚪ SKIP | mobile-chrome | displays brand panel and marketing details on desktop viewport | 0.56s |
| ✅ PASS | chromium | displays mobile logo and hides brand panel on mobile screens | 0.47s |
| ✅ PASS | mobile-chrome | displays mobile logo and hides brand panel on mobile screens | 0.58s |
| ✅ PASS | chromium | requires email and password inputs | 0.46s |
| ✅ PASS | mobile-chrome | requires email and password inputs | 0.58s |
| ✅ PASS | chromium | toggles password visibility between masked and plain text | 0.55s |
| ✅ PASS | mobile-chrome | toggles password visibility between masked and plain text | 0.71s |
| ✅ PASS | chromium | toggles the 'Keep me signed in' checkbox | 0.57s |
| ✅ PASS | mobile-chrome | toggles the 'Keep me signed in' checkbox | 0.58s |
| ✅ PASS | chromium | shows 'Signing in…' state during form submission | 0.55s |
| ✅ PASS | mobile-chrome | shows 'Signing in…' state during form submission | 0.73s |
| ✅ PASS | chromium | verifies 'Forgot password?' link route exists | 0.57s |
| ✅ PASS | mobile-chrome | verifies 'Forgot password?' link route exists | 0.85s |
| ✅ PASS | chromium | verifies 'Request an account' link route exists | 0.60s |
| ✅ PASS | mobile-chrome | verifies 'Request an account' link route exists | 0.74s |
| ✅ PASS | chromium | displays brand panel on desktop viewport | 0.44s |
| ⚪ SKIP | mobile-chrome | displays brand panel on desktop viewport | 0.47s |
| ✅ PASS | chromium | collapses brand panel and shows logo on mobile screens | 0.47s |
| ✅ PASS | mobile-chrome | collapses brand panel and shows logo on mobile screens | 0.57s |
| ✅ PASS | chromium | shows errors for empty fields upon submission | 0.68s |
| ✅ PASS | mobile-chrome | shows errors for empty fields upon submission | 0.70s |
| ✅ PASS | chromium | validates Employee ID pattern (must match CDRRMO-0000) | 0.70s |
| ✅ PASS | mobile-chrome | validates Employee ID pattern (must match CDRRMO-0000) | 0.81s |
| ✅ PASS | chromium | validates password matching | 0.58s |
| ✅ PASS | mobile-chrome | validates password matching | 0.64s |
| ✅ PASS | chromium | toggles visibility for both password inputs | 0.61s |
| ✅ PASS | mobile-chrome | toggles visibility for both password inputs | 0.68s |
| ✅ PASS | chromium | restricts roles to only requestable roles (CDRRMO and IT Staff) | 0.49s |
| ✅ PASS | mobile-chrome | restricts roles to only requestable roles (CDRRMO and IT Staff) | 0.65s |
| ✅ PASS | chromium | submits account request successfully and renders 'Request received' confirmation | 0.79s |
| ✅ PASS | mobile-chrome | submits account request successfully and renders 'Request received' confirmation | 0.83s |
| ✅ PASS | chromium | redirects protected routes to /login when signed out | 0.81s |
| ✅ PASS | mobile-chrome | redirects protected routes to /login when signed out | 0.82s |
| ✅ PASS | chromium | allows unauthenticated access to public routes | 1.00s |
| ✅ PASS | mobile-chrome | allows unauthenticated access to public routes | 0.94s |
| ✅ PASS | chromium | redirects authenticated users away from public auth pages to /dashboard | 2.68s |
| ✅ PASS | mobile-chrome | redirects authenticated users away from public auth pages to /dashboard | 3.25s |
| ✅ PASS | chromium | displays 403 page when non-admin accesses restricted route and links back to dashboard | 1.83s |
| ✅ PASS | mobile-chrome | displays 403 page when non-admin accesses restricted route and links back to dashboard | 1.73s |
| ✅ PASS | chromium | displays 404 page for non-existent route with working link home | 0.78s |
| ✅ PASS | mobile-chrome | displays 404 page for non-existent route with working link home | 0.69s |
| ✅ PASS | chromium | allows CDRRMO personnel to navigate to Weather Monitoring via header nav | 1.79s |
| ✅ PASS | mobile-chrome | allows CDRRMO personnel to navigate to Weather Monitoring via header nav | 1.45s |
| ✅ PASS | chromium | displays live weather metrics, city risk level, PAGASA warnings, forecast, and flood-prone barangays | 2.10s |
| ✅ PASS | mobile-chrome | displays live weather metrics, city risk level, PAGASA warnings, forecast, and flood-prone barangays | 1.94s |
| ✅ PASS | chromium | renders station readings table and 24-hour rainfall outlook chart | 2.26s |
| ✅ PASS | mobile-chrome | renders station readings table and 24-hour rainfall outlook chart | 1.62s |
| ✅ PASS | chromium | displays risk recommendation banner, correlation table, and missed suspension alerts | 2.28s |
| ✅ PASS | mobile-chrome | displays risk recommendation banner, correlation table, and missed suspension alerts | 1.78s |
| ✅ PASS | chromium | renders summary metrics, interactive range filters, charts, and daily log | 3.53s |
| ✅ PASS | mobile-chrome | renders summary metrics, interactive range filters, charts, and daily log | 2.66s |
| ✅ PASS | chromium | redirects unauthenticated visitors to /login | 0.54s |
| ✅ PASS | mobile-chrome | redirects unauthenticated visitors to /login | 0.49s |
| ✅ PASS | chromium | redirects IT Staff to /unauthorized when navigating to /dashboard/weather | 1.48s |
| ✅ PASS | mobile-chrome | redirects IT Staff to /unauthorized when navigating to /dashboard/weather | 1.49s |
| ✅ PASS | chromium | redirects Super Admin to /unauthorized when navigating to /dashboard/weather | 1.35s |
| ✅ PASS | mobile-chrome | redirects Super Admin to /unauthorized when navigating to /dashboard/weather | 1.49s |

---

## 3. Detected Defects & Investigation Logs

> 🎉 **All automated tests passed successfully.** No blocking defects detected.

**Minor UX Observation (`historical-records-page`):**
- In `app/dashboard/records/page.tsx`, `Record_filters` uses uncontrolled inputs (`defaultValue`). Clicking the `"Clear filters"` `<Link href="/dashboard/records">` soft-navigates and resets the URL and table rows, while previously changed `<select>` DOM elements (`Levels`, `Outcome`) retain their visual selection until a page reload or form reset.

---

## 4. Test File Coverage Map

| Feature Branch | E2E Spec File | Tests |
| :--- | :--- | :---: |
| `super-admin-dashboard` | `e2e/super-admin-dashboard.spec.ts` | 10 |
| `historical-records-page` | `e2e/records.spec.ts` | 16 |
| `notifications-page` | `e2e/notifications.spec.ts` | 20 |
| `review-approval-page` | `e2e/review-approval.spec.ts` | 20 |
| `announcement-page` | `e2e/announcements.spec.ts` | 14 |
| `cdrrmo-branch` | `e2e/weather.spec.ts` | 14 |
| `weather-monitoring-page` | `e2e/weather-monitoring.spec.ts` | 14 |
| All roles | `e2e/dashboard-roles.spec.ts` | 6 |
| Auth flows | `e2e/login.spec.ts`, `e2e/register.spec.ts`, `e2e/forgot-password.spec.ts`, `e2e/routing.spec.ts` | 56 |

---

## 5. How to Inspect Evidence
- Interactive HTML report with screenshots & traces: `npx playwright show-report`
- Traces & videos located in: `test-results/`
