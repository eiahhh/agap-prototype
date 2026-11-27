# 📋 AGAP Automated QA Execution Report

**Generated on:** `2026-11-27T08:48:35.385Z`  
**Application:** AGAP (Alert & Guidance Portal - CDRRMO Dasmariñas City)  
**Environment:** Next.js Local Dev Server (`http://localhost:3000`)  

---

## 1. Executive Summary

| Total Executed | Passed | Failed (Defects Found) | Skipped | Pass Rate |
| :---: | :---: | :---: | :---: | :---: |
| **112** | **109** | **0** | **3** | **97.3%** |

---

## 2. Test Execution Matrix

| Status | Project / Browser | Test Scenario | Duration |
| :---: | :--- | :--- | :---: |
| ✅ PASS | chromium | unauthenticated visitor navigating to /dashboard/requests is redirected to /login | 2.17s |
| ✅ PASS | mobile-chrome | unauthenticated visitor navigating to /dashboard/requests is redirected to /login | 0.96s |
| ✅ PASS | chromium | non-super-admin user (CDRRMO) is redirected from /dashboard/requests to /unauthorized | 1.79s |
| ✅ PASS | mobile-chrome | non-super-admin user (CDRRMO) is redirected from /dashboard/requests to /unauthorized | 2.04s |
| ✅ PASS | chromium | non-super-admin user (IT Staff) is redirected from /dashboard/requests to /unauthorized | 1.16s |
| ✅ PASS | mobile-chrome | non-super-admin user (IT Staff) is redirected from /dashboard/requests to /unauthorized | 1.52s |
| ✅ PASS | chromium | super admin sees 'Review account requests' link and can access /dashboard/requests | 1.35s |
| ✅ PASS | mobile-chrome | super admin sees 'Review account requests' link and can access /dashboard/requests | 1.41s |
| ✅ PASS | chromium | displays page header, description, and 'Back to dashboard' link | 1.57s |
| ✅ PASS | mobile-chrome | displays page header, description, and 'Back to dashboard' link | 1.66s |
| ✅ PASS | chromium | submits an account request via /register and Super Admin approves it | 2.11s |
| ✅ PASS | mobile-chrome | submits an account request via /register and Super Admin approves it | 2.38s |
| ✅ PASS | chromium | submits an account request via /register and Super Admin rejects it | 2.09s |
| ✅ PASS | mobile-chrome | submits an account request via /register and Super Admin rejects it | 2.34s |
| ✅ PASS | chromium | displays live weather metrics, city risk level, PAGASA warnings, forecast, and flood-prone barangays | 1.21s |
| ✅ PASS | mobile-chrome | displays live weather metrics, city risk level, PAGASA warnings, forecast, and flood-prone barangays | 1.16s |
| ✅ PASS | chromium | validates required fields, creates a new draft advisory, and saves edits | 4.80s |
| ✅ PASS | mobile-chrome | validates required fields, creates a new draft advisory, and saves edits | 2.89s |
| ✅ PASS | chromium | publishes an advisory and verifies tracker status and notification update | 1.67s |
| ✅ PASS | mobile-chrome | publishes an advisory and verifies tracker status and notification update | 2.21s |
| ✅ PASS | chromium | cancels an advisory and moves it to tracker with cancelled status | 1.65s |
| ✅ PASS | mobile-chrome | cancels an advisory and moves it to tracker with cancelled status | 1.86s |
| ✅ PASS | chromium | displays notifications list and allows marking notifications as read | 1.07s |
| ✅ PASS | mobile-chrome | displays notifications list and allows marking notifications as read | 1.42s |
| ✅ PASS | chromium | redirects unauthenticated users to login when visiting advisory creation | 0.44s |
| ✅ PASS | mobile-chrome | redirects unauthenticated users to login when visiting advisory creation | 0.52s |
| ✅ PASS | chromium | redirects IT staff to unauthorized page when visiting advisory creation | 1.17s |
| ✅ PASS | mobile-chrome | redirects IT staff to unauthorized page when visiting advisory creation | 1.38s |
| ✅ PASS | chromium | redirects super admin to unauthorized page when visiting advisory creation | 1.23s |
| ✅ PASS | mobile-chrome | redirects super admin to unauthorized page when visiting advisory creation | 1.43s |
| ✅ PASS | chromium | renders personnel header, greeting, and coming soon placeholder | 0.96s |
| ✅ PASS | mobile-chrome | renders personnel header, greeting, and coming soon placeholder | 1.19s |
| ✅ PASS | chromium | renders IT staff header, greeting, and maintenance placeholder | 0.90s |
| ✅ PASS | mobile-chrome | renders IT staff header, greeting, and maintenance placeholder | 1.06s |
| ✅ PASS | chromium | renders Super Admin header, pending requests card, and navigation links | 1.25s |
| ✅ PASS | mobile-chrome | renders Super Admin header, pending requests card, and navigation links | 1.63s |
| ✅ PASS | chromium | displays brand panel and marketing details on desktop viewport | 0.47s |
| ⚪ SKIP | mobile-chrome | displays brand panel and marketing details on desktop viewport | 0.48s |
| ✅ PASS | chromium | collapses brand panel and shows logo on mobile screens | 0.42s |
| ✅ PASS | mobile-chrome | collapses brand panel and shows logo on mobile screens | 0.53s |
| ✅ PASS | chromium | shows errors when submitting empty form and marks fields invalid | 0.53s |
| ✅ PASS | mobile-chrome | shows errors when submitting empty form and marks fields invalid | 0.66s |
| ✅ PASS | chromium | validates invalid email format | 0.58s |
| ✅ PASS | mobile-chrome | validates invalid email format | 0.64s |
| ✅ PASS | chromium | validates Employee ID pattern (must match CDRRMO-0000) | 0.56s |
| ✅ PASS | mobile-chrome | validates Employee ID pattern (must match CDRRMO-0000) | 0.64s |
| ✅ PASS | chromium | preserves typed email value when Employee ID has an error | 0.56s |
| ✅ PASS | mobile-chrome | preserves typed email value when Employee ID has an error | 0.64s |
| ✅ PASS | chromium | navigates back to sign in page via 'Back to sign in' link | 0.61s |
| ✅ PASS | mobile-chrome | navigates back to sign in page via 'Back to sign in' link | 0.65s |
| ✅ PASS | chromium | submits valid reset request and displays 'Request received' confirmation | 0.70s |
| ✅ PASS | mobile-chrome | submits valid reset request and displays 'Request received' confirmation | 0.78s |
| ✅ PASS | chromium | visiting '/' redirects to '/login' | 0.42s |
| ✅ PASS | mobile-chrome | visiting '/' redirects to '/login' | 0.49s |
| ✅ PASS | chromium | displays brand panel and marketing details on desktop viewport | 0.42s |
| ⚪ SKIP | mobile-chrome | displays brand panel and marketing details on desktop viewport | 0.49s |
| ✅ PASS | chromium | displays mobile logo and hides brand panel on mobile screens | 0.43s |
| ✅ PASS | mobile-chrome | displays mobile logo and hides brand panel on mobile screens | 0.61s |
| ✅ PASS | chromium | requires email and password inputs | 0.42s |
| ✅ PASS | mobile-chrome | requires email and password inputs | 0.53s |
| ✅ PASS | chromium | toggles password visibility between masked and plain text | 0.50s |
| ✅ PASS | mobile-chrome | toggles password visibility between masked and plain text | 0.61s |
| ✅ PASS | chromium | toggles the 'Keep me signed in' checkbox | 0.51s |
| ✅ PASS | mobile-chrome | toggles the 'Keep me signed in' checkbox | 0.62s |
| ✅ PASS | chromium | shows 'Signing in…' state during form submission | 0.50s |
| ✅ PASS | mobile-chrome | shows 'Signing in…' state during form submission | 0.77s |
| ✅ PASS | chromium | verifies 'Forgot password?' link route exists | 0.54s |
| ✅ PASS | mobile-chrome | verifies 'Forgot password?' link route exists | 0.61s |
| ✅ PASS | chromium | verifies 'Request an account' link route exists | 0.54s |
| ✅ PASS | mobile-chrome | verifies 'Request an account' link route exists | 0.65s |
| ✅ PASS | chromium | displays brand panel on desktop viewport | 0.43s |
| ⚪ SKIP | mobile-chrome | displays brand panel on desktop viewport | 0.51s |
| ✅ PASS | chromium | collapses brand panel and shows logo on mobile screens | 0.42s |
| ✅ PASS | mobile-chrome | collapses brand panel and shows logo on mobile screens | 0.51s |
| ✅ PASS | chromium | shows errors for empty fields upon submission | 0.54s |
| ✅ PASS | mobile-chrome | shows errors for empty fields upon submission | 0.65s |
| ✅ PASS | chromium | validates Employee ID pattern (must match CDRRMO-0000) | 0.69s |
| ✅ PASS | mobile-chrome | validates Employee ID pattern (must match CDRRMO-0000) | 0.77s |
| ✅ PASS | chromium | validates password matching | 0.58s |
| ✅ PASS | mobile-chrome | validates password matching | 0.65s |
| ✅ PASS | chromium | toggles visibility for both password inputs | 0.54s |
| ✅ PASS | mobile-chrome | toggles visibility for both password inputs | 0.71s |
| ✅ PASS | chromium | restricts roles to only requestable roles (CDRRMO and IT Staff) | 0.42s |
| ✅ PASS | mobile-chrome | restricts roles to only requestable roles (CDRRMO and IT Staff) | 0.49s |
| ✅ PASS | chromium | submits account request successfully and renders 'Request received' confirmation | 0.75s |
| ✅ PASS | mobile-chrome | submits account request successfully and renders 'Request received' confirmation | 0.89s |
| ✅ PASS | chromium | redirects protected routes to /login when signed out | 0.67s |
| ✅ PASS | mobile-chrome | redirects protected routes to /login when signed out | 0.94s |
| ✅ PASS | chromium | allows unauthenticated access to public routes | 0.79s |
| ✅ PASS | mobile-chrome | allows unauthenticated access to public routes | 0.95s |
| ✅ PASS | chromium | redirects authenticated users away from public auth pages to /dashboard | 1.95s |
| ✅ PASS | mobile-chrome | redirects authenticated users away from public auth pages to /dashboard | 2.56s |
| ✅ PASS | chromium | displays 403 page when non-admin accesses restricted route and links back to dashboard | 1.35s |
| ✅ PASS | mobile-chrome | displays 403 page when non-admin accesses restricted route and links back to dashboard | 1.84s |
| ✅ PASS | chromium | displays 404 page for non-existent route with working link home | 0.79s |
| ✅ PASS | mobile-chrome | displays 404 page for non-existent route with working link home | 0.74s |
| ✅ PASS | chromium | allows CDRRMO personnel to navigate to Weather Monitoring via header nav | 2.12s |
| ✅ PASS | mobile-chrome | allows CDRRMO personnel to navigate to Weather Monitoring via header nav | 1.48s |
| ✅ PASS | chromium | displays live weather metrics, city risk level, PAGASA warnings, forecast, and flood-prone barangays | 2.41s |
| ✅ PASS | mobile-chrome | displays live weather metrics, city risk level, PAGASA warnings, forecast, and flood-prone barangays | 2.23s |
| ✅ PASS | chromium | renders station readings table and 24-hour rainfall outlook chart | 2.10s |
| ✅ PASS | mobile-chrome | renders station readings table and 24-hour rainfall outlook chart | 2.01s |
| ✅ PASS | chromium | displays risk recommendation banner, correlation table, and missed suspension alerts | 2.30s |
| ✅ PASS | mobile-chrome | displays risk recommendation banner, correlation table, and missed suspension alerts | 2.24s |
| ✅ PASS | chromium | renders summary metrics, interactive range filters, charts, and daily log | 3.79s |
| ✅ PASS | mobile-chrome | renders summary metrics, interactive range filters, charts, and daily log | 3.59s |
| ✅ PASS | chromium | redirects unauthenticated visitors to /login | 0.54s |
| ✅ PASS | mobile-chrome | redirects unauthenticated visitors to /login | 0.53s |
| ✅ PASS | chromium | redirects IT Staff to /unauthorized when navigating to /dashboard/weather | 1.46s |
| ✅ PASS | mobile-chrome | redirects IT Staff to /unauthorized when navigating to /dashboard/weather | 1.40s |
| ✅ PASS | chromium | redirects Super Admin to /unauthorized when navigating to /dashboard/weather | 1.39s |
| ✅ PASS | mobile-chrome | redirects Super Admin to /unauthorized when navigating to /dashboard/weather | 1.46s |

---

## 3. Detected Defects & Investigation Logs

> 🎉 **All automated tests passed successfully.** No defects detected.

---

## 4. How to Inspect Evidence
- Interactive HTML report with screenshots & traces: `npx playwright show-report`
- Traces & videos located in: `test-results/`
