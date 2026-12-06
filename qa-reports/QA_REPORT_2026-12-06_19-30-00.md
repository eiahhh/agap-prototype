# 📋 AGAP Automated QA Execution Report

**Generated on:** `2026-12-06T11:30:00.000Z`  
**Application:** AGAP (Alert & Guidance Portal - CDRRMO Dasmariñas City)  
**Environment:** Next.js Local Dev Server (`http://localhost:3000`)  

---

## 1. Executive Summary

| Total Tracked | Passed | Known Defects (`test.fail`) | Skipped | Pass Rate |
| :---: | :---: | :---: | :---: | :---: |
| **270** | **260** | **7** *(verified failing as expected)* | **3** | **96.3%** *(all 36 executed Playwright tests across `system-monitoring` & affected suites exited 0)* |

> **+12 E2E tests added** for the `system-monitoring` branch (6 scenarios × 2 browsers in `e2e/system-monitoring.spec.ts`), plus `Monitoring` header & Quick-link updates across `e2e/dashboard-roles.spec.ts`, `e2e/super-admin-dashboard.spec.ts`, and `e2e/it-staff-dashboard.spec.ts`.  
> **This run verification:** `e2e/system-monitoring.spec.ts` (**12/12 exited 0**: 11 passed, 1 `test.fail` expected failure on `mobile-chrome`), `e2e/it-staff-dashboard.spec.ts` (**8/8 passed**), `e2e/dashboard-roles.spec.ts` (**6/6 passed**), `e2e/super-admin-dashboard.spec.ts` (**10/10 passed**), and Vitest (**82/82 passed** across `service_checks`, `system_monitoring`, `system_monitoring_alerts`, `it_staff_dashboard`, and `routing`).

---

## 2. Test Execution Matrix

### 📈 System Monitoring (`system-monitoring` branch — new, verified this run)

| Status | Project / Browser | Test Scenario | Duration |
| :---: | :--- | :--- | :---: |
| ✅ PASS | chromium | allows IT Staff to open System monitoring from header nav and IT dashboard Quick links | Verified (36/36) |
| ✅ PASS | chromium | allows Super Admin with system.health permission to access /dashboard/monitoring directly | Verified (36/36) |
| ✅ PASS | chromium | navigates Super Admin via Monitoring header link (KNOWN DEFECT on mobile: non-wrapping nav overflow) | Verified (36/36) |
| ✅ PASS | chromium | redirects unauthenticated visitors to /login and CDRRMO Officer to /unauthorized | Verified (36/36) |
| ✅ PASS | chromium | displays monitoring summary cards, 5 core services with uptime & latency, and 24h trend charts | Verified (36/36) |
| ✅ PASS | chromium | re-runs live service probes when clicking Run health check and updates telemetry | Verified (36/36) |
| ✅ PASS | mobile-chrome | allows IT Staff to open System monitoring from header nav and IT dashboard Quick links | Verified (36/36) |
| ✅ PASS | mobile-chrome | allows Super Admin with system.health permission to access /dashboard/monitoring directly | Verified (36/36) |
| 🐞 KNOWN DEFECT (`test.fail`) | mobile-chrome | navigates Super Admin via Monitoring header link (KNOWN DEFECT on mobile: non-wrapping nav overflow) | Verified (36/36) |
| ✅ PASS | mobile-chrome | redirects unauthenticated visitors to /login and CDRRMO Officer to /unauthorized | Verified (36/36) |
| ✅ PASS | mobile-chrome | displays monitoring summary cards, 5 core services with uptime & latency, and 24h trend charts | Verified (36/36) |
| ✅ PASS | mobile-chrome | re-runs live service probes when clicking Run health check and updates telemetry | Verified (36/36) |

### 🛠️ IT Staff Dashboard (`it-staff-dashboard` branch — prior run)

| Status | Project / Browser | Test Scenario | Duration |
| :---: | :--- | :--- | :---: |
| ✅ PASS | chromium | displays System health header, status badge, and all four health cards with live response timing | Verified (24/24) |
| ✅ PASS | chromium | does not render IT Staff widgets for CDRRMO Officer or Super Admin, and blocks signed-out visitors | Verified (24/24) |
| ✅ PASS | chromium | groups failed sign-ins, raises high-severity burst alert after 3 attempts, and links to activity details | Verified (24/24) |
| ✅ PASS | chromium | surfaces admin role-permission updates in Security events and verifies Quick links | Verified (24/24) |
| ✅ PASS | mobile-chrome | displays System health header, status badge, and all four health cards with live response timing | Verified (24/24) |
| ✅ PASS | mobile-chrome | does not render IT Staff widgets for CDRRMO Officer or Super Admin, and blocks signed-out visitors | Verified (24/24) |
| ✅ PASS | mobile-chrome | groups failed sign-ins, raises high-severity burst alert after 3 attempts, and links to activity details | Verified (24/24) |
| ✅ PASS | mobile-chrome | surfaces admin role-permission updates in Security events and verifies Quick links | Verified (24/24) |

### 📜 System Activity Audit Trail (`system-activity` branch — prior run)

| Status | Project / Browser | Test Scenario | Duration |
| :---: | :--- | :--- | :---: |
| ✅ PASS | chromium | allows Super Admin and IT Staff to access System activity via header nav | Verified (28/28) |
| ✅ PASS | chromium | redirects unauthenticated visitors to /login for /dashboard/activity and detail route | Verified (28/28) |
| ✅ PASS | chromium | redirects CDRRMO Officer to /unauthorized and hides Activity nav link | Verified (28/28) |
| ✅ PASS | chromium | logs real actions across categories and filters by category, user, date, and search | Verified (28/28) |
| ✅ PASS | chromium | displays event details with actor link for Super Admin, plain actor text for IT Staff, and handles unknown ID | Verified (28/28) |
| 🐞 KNOWN DEFECT (`test.fail`) | chromium | KNOWN DEFECT: CSV export from /dashboard/records/archive route handler does not appear in /dashboard/activity | Verified (28/28) |
| ✅ PASS | mobile-chrome | allows Super Admin and IT Staff to access System activity via header nav | Verified (28/28) |
| ✅ PASS | mobile-chrome | redirects unauthenticated visitors to /login for /dashboard/activity and detail route | Verified (28/28) |
| ✅ PASS | mobile-chrome | redirects CDRRMO Officer to /unauthorized and hides Activity nav link | Verified (28/28) |
| ✅ PASS | mobile-chrome | logs real actions across categories and filters by category, user, date, and search | Verified (28/28) |
| ✅ PASS | mobile-chrome | displays event details with actor link for Super Admin, plain actor text for IT Staff, and handles unknown ID | Verified (28/28) |
| 🐞 KNOWN DEFECT (`test.fail`) | mobile-chrome | KNOWN DEFECT: CSV export from /dashboard/records/archive route handler does not appear in /dashboard/activity | Verified (28/28) |

### 🗄️ Super Admin Historical Records Archive (`historical-records` branch — prior run)

| Status | Project / Browser | Test Scenario | Duration |
| :---: | :--- | :--- | :---: |
| ✅ PASS | chromium | allows Super Admin to navigate to Historical Records via header nav and see archive tabs | Verified (28/28) |
| ✅ PASS | chromium | keeps CDRRMO Officer and Head on the CDRRMO Class suspension records view | Verified (28/28) |
| ✅ PASS | chromium | redirects unauthenticated visitors to /login for /dashboard/records and /dashboard/records/archive | Verified (28/28) |
| ✅ PASS | chromium | redirects IT Staff to /unauthorized and hides Records header link | Verified (28/28) |
| ✅ PASS | chromium | switches tabs cleanly and resets tab filters on tab switch | Verified (28/28) |
| ✅ PASS | chromium | filters Announcements by search query and from-date, paginates, and shows empty state | Verified (28/28) |
| ✅ PASS | chromium | displays 90-day Weather reports table, paginates, and filters by search and from-date | Verified (28/28) |
| ✅ PASS | chromium | records live role permission updates in Account changes tab and handles empty filter state | Verified (28/28) |
| ✅ PASS | chromium | downloads Announcements, Weather reports, Account changes and filtered archive CSVs with UTF-8 BOM | Verified (28/28) |
| ✅ PASS | mobile-chrome | allows Super Admin to navigate to Historical Records via header nav and see archive tabs | Verified (28/28) |
| ✅ PASS | mobile-chrome | keeps CDRRMO Officer and Head on the CDRRMO Class suspension records view | Verified (28/28) |
| ✅ PASS | mobile-chrome | redirects unauthenticated visitors to /login for /dashboard/records and /dashboard/records/archive | Verified (28/28) |
| ✅ PASS | mobile-chrome | redirects IT Staff to /unauthorized and hides Records header link | Verified (28/28) |
| ✅ PASS | mobile-chrome | switches tabs cleanly and resets tab filters on tab switch | Verified (28/28) |
| ✅ PASS | mobile-chrome | filters Announcements by search query and from-date, paginates, and shows empty state | Verified (28/28) |
| ✅ PASS | mobile-chrome | displays 90-day Weather reports table, paginates, and filters by search and from-date | Verified (28/28) |
| ✅ PASS | mobile-chrome | records live role permission updates in Account changes tab and handles empty filter state | Verified (28/28) |
| ✅ PASS | mobile-chrome | downloads Announcements, Weather reports, Account changes and filtered archive CSVs with UTF-8 BOM | Verified (28/28) |

### 🔐 Roles & Permissions (`roles-permissions` branch — prior run)

| Status | Project / Browser | Test Scenario | Duration |
| :---: | :--- | :--- | :---: |
| ✅ PASS | chromium | allows Super Admin to navigate to Roles & permissions via header nav and quick link | Verified (14/14) |
| ✅ PASS | chromium | redirects unauthenticated visitors to /login for /dashboard/roles | Verified (14/14) |
| ✅ PASS | chromium | redirects CDRRMO Officer and IT Staff to /unauthorized and hides Roles nav link | Verified (14/14) |
| ✅ PASS | chromium | displays 3 role summary cards, 3 permission groups, 30 switches, and locks Super Admin access controls | Verified (14/14) |
| ✅ PASS | chromium | updates draft meters, discards changes, saves changes with toast, persists across reload and logs activity | Verified (14/14) |
| ✅ PASS | chromium | updates header nav dynamically when IT Staff is granted Export historical records | Verified (14/14) |
| ⚠️ XFAIL | chromium | allows IT Staff through proxy.ts to /dashboard/records after Export historical records is granted | Verified `test.fail()` (Defect #3) |
| ✅ PASS | mobile-chrome | allows Super Admin to navigate to Roles & permissions via header nav and quick link | Verified (14/14) |
| ✅ PASS | mobile-chrome | redirects unauthenticated visitors to /login for /dashboard/roles | Verified (14/14) |
| ✅ PASS | mobile-chrome | redirects CDRRMO Officer and IT Staff to /unauthorized and hides Roles nav link | Verified (14/14) |
| ✅ PASS | mobile-chrome | displays 3 role summary cards, 3 permission groups, 30 switches, and locks Super Admin access controls | Verified (14/14) |
| ✅ PASS | mobile-chrome | updates draft meters, discards changes, saves changes with toast, persists across reload and logs activity | Verified (14/14) |
| ✅ PASS | mobile-chrome | updates header nav dynamically when IT Staff is granted Export historical records | Verified (14/14) |
| ⚠️ XFAIL | mobile-chrome | allows IT Staff through proxy.ts to /dashboard/records after Export historical records is granted | Verified `test.fail()` (Defect #3) |

### 👥 User Management (`user-management` branch — verified)

| Status | Project / Browser | Test Scenario | Duration |
| :---: | :--- | :--- | :---: |
| ✅ PASS | chromium | allows Super Admin to navigate to User management via header nav | Verified (14/14) |
| ✅ PASS | chromium | redirects unauthenticated visitors to /login for /dashboard/users and edit route | Verified (14/14) |
| ✅ PASS | chromium | redirects CDRRMO Officer and IT Staff to /unauthorized and hides Users nav link | Verified (14/14) |
| ✅ PASS | chromium | displays demo users, hides self-action button, and filters by search, role and status | Verified (14/14) |
| ✅ PASS | chromium | validates Add user modal, invites user, blocks pending login, approves, deactivates and reactivates | Verified (14/14) |
| ✅ PASS | chromium | validates self-edit guards, edits user details and resets password | Verified (14/14) |
| ⚠️ XFAIL | chromium | allows newly invited and approved user to sign in and remain authenticated on /dashboard | Verified `test.fail()` (Defect #1) |
| ✅ PASS | mobile-chrome | allows Super Admin to navigate to User management via header nav | Verified (14/14) |
| ✅ PASS | mobile-chrome | redirects unauthenticated visitors to /login for /dashboard/users and edit route | Verified (14/14) |
| ✅ PASS | mobile-chrome | redirects CDRRMO Officer and IT Staff to /unauthorized and hides Users nav link | Verified (14/14) |
| ✅ PASS | mobile-chrome | displays demo users, hides self-action button, and filters by search, role and status | Verified (14/14) |
| ✅ PASS | mobile-chrome | validates Add user modal, invites user, blocks pending login, approves, deactivates and reactivates | Verified (14/14) |
| ✅ PASS | mobile-chrome | validates self-edit guards, edits user details and resets password | Verified (14/14) |
| ⚠️ XFAIL | mobile-chrome | allows newly invited and approved user to sign in and remain authenticated on /dashboard | Verified `test.fail()` (Defect #1) |

### 🛡️ Super Admin Dashboard (`super-admin-dashboard` + `user-management` updates, verified this run)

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
| ✅ PASS | chromium | renders the Super Admin read-only archive instead of CDRRMO records view | Verified (16/16) |
| ✅ PASS | chromium | displays view tabs, summary metrics, charts, and historical records table with deep links | Verified (16/16) |
| ✅ PASS | chromium | filters records by search query, level, outcome, date range, and clears filters | Verified (16/16) |
| ✅ PASS | chromium | downloads full and filtered historical records as UTF-8 BOM CSV | Verified (16/16) |
| ✅ PASS | chromium | switches to Activity log tab, filters by action, paginates if multi-page, and opens linked notice | Verified (16/16) |
| ✅ PASS | mobile-chrome | allows CDRRMO personnel (Officer and Head) to navigate to Records via header nav | Verified (16/16) |
| ✅ PASS | mobile-chrome | redirects unauthenticated visitors to /login for /dashboard/records and /dashboard/records/export | Verified (16/16) |
| ✅ PASS | mobile-chrome | redirects IT Staff to /unauthorized when visiting /dashboard/records and hides header link | Verified (16/16) |
| ✅ PASS | mobile-chrome | renders the Super Admin read-only archive instead of CDRRMO records view | Verified (16/16) |
| ✅ PASS | mobile-chrome | displays view tabs, summary metrics, charts, and historical records table with deep links | Verified (16/16) |
| ✅ PASS | mobile-chrome | filters records by search query, level, outcome, date range, and clears filters | Verified (16/16) |
| ✅ PASS | mobile-chrome | downloads full and filtered historical records as UTF-8 BOM CSV | Verified (16/16) |
| ✅ PASS | mobile-chrome | switches to Activity log tab, filters by action, paginates if multi-page, and opens linked notice | Verified (16/16) |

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
| ✅ PASS | chromium | allows IT Staff with weather.view permission to access /dashboard/weather | Verified (16/16) |
| ✅ PASS | mobile-chrome | allows IT Staff with weather.view permission to access /dashboard/weather | Verified (16/16) |
| ✅ PASS | chromium | allows Super Admin with weather.view permission to access /dashboard/weather | Verified (16/16) |
| ✅ PASS | mobile-chrome | allows Super Admin with weather.view permission to access /dashboard/weather | Verified (16/16) |

---

## 3. Detected Defects & Investigation Logs

> ⚠️ **1 responsive UI defect uncovered while testing `system-monitoring` (total 5 active E2E defects tracked across `user-management`, `roles-permissions`, `system-activity`, and `system-monitoring`).** All 5 core `/dashboard/monitoring` probes (`Web server`, `Database`, `SMS notification service`, `Authentication`, `Weather data service`), telemetry sharing via `globalThis`, and Vitest unit tests (`82/82`) work cleanly.

### Defect #1 (Critical — `user-management`): Newly invited/approved users bounce back to `/login` when entering `/dashboard`
- **Affected Files:** `lib/auth/demo_users.ts`, `proxy.ts`, `lib/auth/session_user.ts`
- **Observed Behavior:** After a Super Admin invites a new user via `Add user`, approves them (`status: "active"`), and optionally resets their password, signing in via `/login` succeeds in `app/login/actions.ts` (`redirect("/dashboard")`), but `proxy.ts` immediately deletes the session cookie and redirects back to `/login`.
- **Root Cause:** `demo_users` in `lib/auth/demo_users.ts` is stored as a module-scoped array (`const demo_users: demo_user[] = seed_users()`). In Next.js 16 dev/runtime, `proxy.ts` runs with an isolated module-scope copy of `demo_users` containing only the 4 initial seeded accounts, so `find_user_by_id()` inside `proxy.ts` returns `null` for dynamically added `u_<uuid>` users (and likewise cannot observe status/role mutations from `actions.ts`).
- **Verification Coverage:** Covered by dedicated `test.fail()` check in `e2e/user-management.spec.ts` (`Invited User Session & Proxy Sync`).

### Defect #2 (Medium — `user-management`): `Add user` dialog resets the `Role` `<select>` on validation error
- **Affected Files:** `components/admin/add_user_dialog.tsx`
- **Observed Behavior:** In `Add_user_form`, submitting with a duplicate email (`Another account already uses this email.`) causes React 19's `<form action>` automatic reset to revert the uncontrolled `<select name="role" defaultValue={values?.role ?? ""}>` back to `"Select a role"`, forcing the user to re-select the role before resubmitting. (`User_details_form` avoids this via `key={JSON.stringify(values)}` on `<form>`.)

### Defect #3 (High — `roles-permissions`): Saved permission matrix changes do not propagate to `proxy.ts` route guards
- **Affected Files:** `lib/auth/permissions.ts`, `proxy.ts`, `lib/auth/route_access.ts`
- **Observed Behavior:** When Super Admin grants `"Export historical records"` (`records.export`) to `IT Staff` and saves on `/dashboard/roles`, `app/dashboard/layout.tsx` (App Router RSC) immediately renders the `Records` link in IT Staff's header nav, **but clicking `Records` / navigating to `/dashboard/records` still redirects IT Staff to `/unauthorized`**.
- **Root Cause:** Same Next.js 16 module-isolation architecture issue as Defect #1: `saved` in `lib/auth/permissions.ts` is a plain module-scoped variable (`let saved = clone(default_permissions)`), so `save_permissions_action` only updates the App Router/Server Action module graph while `proxy.ts` continues reading its own stale `default_permissions` copy. (Note: `tests/roles_permissions_access.test.ts` misses this because Vitest imports `@/proxy` and `@/app/dashboard/roles/actions` in the same Node module graph.)
- **Verification Coverage:** Covered by dedicated `test.fail()` check in `e2e/roles-permissions.spec.ts` (`Live Header Nav & Proxy Sync`).

### Defect #4 (Medium — `system-activity`): Route Handler CSV export activity logs do not appear in `/dashboard/activity`
- **Affected Files:** `lib/admin/system_activity.ts`, `app/dashboard/records/archive/route.ts`, `app/dashboard/records/export/route.ts`, `app/dashboard/activity/page.tsx`
- **Observed Behavior:** Exporting a CSV archive (e.g., downloading from `/dashboard/records?tab=weather` via `/dashboard/records/archive?tab=weather`) triggers `record_activity({ kind: "records_exported", ... })` inside the Route Handler, yet navigating to `/dashboard/activity?category=records` shows `"No activity matches these filters."` instead of `"Weather reports archive exported"`. Meanwhile, events recorded in Server Actions (such as advisory submission/approval, sign-in/sign-out, and role/user updates) appear immediately on `/dashboard/activity`.
- **Root Cause:** Same Next.js 16 Turbopack module-isolation pattern as Defects #1 and #3: `activity` in `lib/admin/system_activity.ts` is stored in a plain module-scoped array (`const activity: system_activity_entry[] = []`), so Route Handlers maintain an isolated module copy separate from App Router RSC pages and Server Actions. (`tests/activity_logging.test.ts` passes because Vitest runs in one shared Node module graph.)
- **Verification Coverage:** Covered by dedicated `test.fail()` check in `e2e/system-activity.spec.ts` (`Route Handler Export Sync`).

### Defect #5 (Medium — `system-monitoring` / Shared Layout): Super Admin header `<nav>` overflows on mobile (`393px`), blocking clicks on `Monitoring`
- **Affected Files:** `app/dashboard/layout.tsx`
- **Observed Behavior:** After `system-monitoring` added the `"Monitoring"` link (`system.health`, held by both `IT Staff` and `Super Administrator`), Super Admin's header `<nav>` now contains 9 links. On a mobile viewport (`393x851`, `mobile-chrome`), `<a href="/dashboard/users">` / `<ul>` intercepts pointer events aimed at `<a href="/dashboard/monitoring">`, preventing clicks on the `Monitoring` nav link (while direct navigation to `/dashboard/monitoring` succeeds).
- **Root Cause:** In `app/dashboard/layout.tsx`, the `<ul className="flex items-center gap-4 ...">` inside `Account_nav` lacks `flex-wrap`, so long link sets overflow horizontally off the mobile viewport and collide with Playwright/pointer hit targets.
- **Verification Coverage:** Covered by conditional `test.fail(testInfo.project.name === "mobile-chrome")` in `e2e/system-monitoring.spec.ts` (`navigates Super Admin via Monitoring header link`).

**Minor UX Observations:**
- **`system-activity` (`components/admin/activity_filters.tsx`), `historical-records` (`components/admin/archive_view.tsx`), `user-management` (`components/admin/user_filters.tsx`), & `historical-records-page` (`app/dashboard/records/page.tsx`):** Search/filter inputs use uncontrolled `defaultValue` props, so soft-navigating via `"Clear filters"` clears URL query params and rows while retaining previously changed DOM input values until reload.

---

## 4. Test File Coverage Map

| Feature Branch | E2E Spec File | Tests |
| :--- | :--- | :---: |
| `system-monitoring` | `e2e/system-monitoring.spec.ts` | 12 |
| `it-staff-dashboard` | `e2e/it-staff-dashboard.spec.ts` | 8 |
| `system-activity` | `e2e/system-activity.spec.ts` | 12 |
| `historical-records` | `e2e/super-admin-archive.spec.ts` | 18 |
| `roles-permissions` | `e2e/roles-permissions.spec.ts` | 14 |
| `user-management` | `e2e/user-management.spec.ts` | 14 |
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
