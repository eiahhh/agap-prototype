# 📋 AGAP Automated QA Execution Report

**Generated on:** `2026-11-26T06:11:19.552Z`  
**Application:** AGAP (Alert & Guidance Portal - CDRRMO Dasmariñas City)  
**Environment:** Next.js Local Dev Server (`http://localhost:3000`)  

---

## 1. Executive Summary

| Total Executed | Passed | Failed (Defects Found) | Skipped | Pass Rate |
| :---: | :---: | :---: | :---: | :---: |
| **96** | **93** | **0** | **3** | **96.9%** |

---

## 2. Test Execution Matrix

| Status | Project / Browser | Test Scenario | Duration |
| :---: | :--- | :--- | :---: |
| ✅ PASS | chromium | unauthenticated visitor navigating to /dashboard/requests is redirected to /login | 2.17s |
| ✅ PASS | mobile-chrome | unauthenticated visitor navigating to /dashboard/requests is redirected to /login | 1.35s |
| ✅ PASS | chromium | non-super-admin user (CDRRMO) is redirected from /dashboard/requests to /unauthorized | 3.44s |
| ✅ PASS | mobile-chrome | non-super-admin user (CDRRMO) is redirected from /dashboard/requests to /unauthorized | 3.00s |
| ✅ PASS | chromium | non-super-admin user (IT Staff) is redirected from /dashboard/requests to /unauthorized | 2.26s |
| ✅ PASS | mobile-chrome | non-super-admin user (IT Staff) is redirected from /dashboard/requests to /unauthorized | 2.02s |
| ✅ PASS | chromium | super admin sees 'Review account requests' link and can access /dashboard/requests | 2.12s |
| ✅ PASS | mobile-chrome | super admin sees 'Review account requests' link and can access /dashboard/requests | 2.06s |
| ✅ PASS | chromium | displays page header, description, and 'Back to dashboard' link | 2.49s |
| ✅ PASS | mobile-chrome | displays page header, description, and 'Back to dashboard' link | 2.25s |
| ✅ PASS | chromium | submits an account request via /register and Super Admin approves it | 3.15s |
| ✅ PASS | mobile-chrome | submits an account request via /register and Super Admin approves it | 3.37s |
| ✅ PASS | chromium | submits an account request via /register and Super Admin rejects it | 3.52s |
| ✅ PASS | mobile-chrome | submits an account request via /register and Super Admin rejects it | 3.56s |
| ✅ PASS | chromium | displays live weather metrics, city risk level, PAGASA warnings, forecast, and flood-prone barangays | 1.75s |
| ✅ PASS | mobile-chrome | displays live weather metrics, city risk level, PAGASA warnings, forecast, and flood-prone barangays | 2.53s |
| ✅ PASS | chromium | validates required fields, creates a new draft advisory, and saves edits | 5.11s |
| ✅ PASS | mobile-chrome | validates required fields, creates a new draft advisory, and saves edits | 3.95s |
| ✅ PASS | chromium | publishes an advisory and verifies tracker status and notification update | 2.82s |
| ✅ PASS | mobile-chrome | publishes an advisory and verifies tracker status and notification update | 2.69s |
| ✅ PASS | chromium | cancels an advisory and moves it to tracker with cancelled status | 3.12s |
| ✅ PASS | mobile-chrome | cancels an advisory and moves it to tracker with cancelled status | 3.08s |
| ✅ PASS | chromium | displays notifications list and allows marking notifications as read | 1.84s |
| ✅ PASS | mobile-chrome | displays notifications list and allows marking notifications as read | 2.58s |
| ✅ PASS | chromium | redirects unauthenticated users to login when visiting advisory creation | 0.84s |
| ✅ PASS | mobile-chrome | redirects unauthenticated users to login when visiting advisory creation | 1.09s |
| ✅ PASS | chromium | redirects IT staff to unauthorized page when visiting advisory creation | 2.07s |
| ✅ PASS | mobile-chrome | redirects IT staff to unauthorized page when visiting advisory creation | 2.37s |
| ✅ PASS | chromium | redirects super admin to unauthorized page when visiting advisory creation | 2.10s |
| ✅ PASS | mobile-chrome | redirects super admin to unauthorized page when visiting advisory creation | 2.34s |
| ✅ PASS | chromium | renders personnel header, greeting, and coming soon placeholder | 1.80s |
| ✅ PASS | mobile-chrome | renders personnel header, greeting, and coming soon placeholder | 1.79s |
| ✅ PASS | chromium | renders IT staff header, greeting, and maintenance placeholder | 1.71s |
| ✅ PASS | mobile-chrome | renders IT staff header, greeting, and maintenance placeholder | 1.58s |
| ✅ PASS | chromium | renders Super Admin header, pending requests card, and navigation links | 2.39s |
| ✅ PASS | mobile-chrome | renders Super Admin header, pending requests card, and navigation links | 3.03s |
| ✅ PASS | chromium | displays brand panel and marketing details on desktop viewport | 0.90s |
| ⚪ SKIP | mobile-chrome | displays brand panel and marketing details on desktop viewport | 0.89s |
| ✅ PASS | chromium | collapses brand panel and shows logo on mobile screens | 0.88s |
| ✅ PASS | mobile-chrome | collapses brand panel and shows logo on mobile screens | 0.92s |
| ✅ PASS | chromium | shows errors when submitting empty form and marks fields invalid | 1.27s |
| ✅ PASS | mobile-chrome | shows errors when submitting empty form and marks fields invalid | 1.17s |
| ✅ PASS | chromium | validates invalid email format | 1.18s |
| ✅ PASS | mobile-chrome | validates invalid email format | 1.32s |
| ✅ PASS | chromium | validates Employee ID pattern (must match CDRRMO-0000) | 0.97s |
| ✅ PASS | mobile-chrome | validates Employee ID pattern (must match CDRRMO-0000) | 1.06s |
| ✅ PASS | chromium | preserves typed email value when Employee ID has an error | 0.98s |
| ✅ PASS | mobile-chrome | preserves typed email value when Employee ID has an error | 1.28s |
| ✅ PASS | chromium | navigates back to sign in page via 'Back to sign in' link | 1.06s |
| ✅ PASS | mobile-chrome | navigates back to sign in page via 'Back to sign in' link | 1.15s |
| ✅ PASS | chromium | submits valid reset request and displays 'Request received' confirmation | 1.30s |
| ✅ PASS | mobile-chrome | submits valid reset request and displays 'Request received' confirmation | 1.63s |
| ✅ PASS | chromium | visiting '/' redirects to '/login' | 0.88s |
| ✅ PASS | mobile-chrome | visiting '/' redirects to '/login' | 0.83s |
| ✅ PASS | chromium | displays brand panel and marketing details on desktop viewport | 0.96s |
| ⚪ SKIP | mobile-chrome | displays brand panel and marketing details on desktop viewport | 0.88s |
| ✅ PASS | chromium | displays mobile logo and hides brand panel on mobile screens | 0.79s |
| ✅ PASS | mobile-chrome | displays mobile logo and hides brand panel on mobile screens | 0.99s |
| ✅ PASS | chromium | requires email and password inputs | 0.77s |
| ✅ PASS | mobile-chrome | requires email and password inputs | 1.09s |
| ✅ PASS | chromium | toggles password visibility between masked and plain text | 1.12s |
| ✅ PASS | mobile-chrome | toggles password visibility between masked and plain text | 1.19s |
| ✅ PASS | chromium | toggles the 'Keep me signed in' checkbox | 0.87s |
| ✅ PASS | mobile-chrome | toggles the 'Keep me signed in' checkbox | 1.27s |
| ✅ PASS | chromium | shows 'Signing in…' state during form submission | 1.04s |
| ✅ PASS | mobile-chrome | shows 'Signing in…' state during form submission | 1.09s |
| ✅ PASS | chromium | verifies 'Forgot password?' link route exists | 1.02s |
| ✅ PASS | mobile-chrome | verifies 'Forgot password?' link route exists | 1.29s |
| ✅ PASS | chromium | verifies 'Request an account' link route exists | 1.14s |
| ✅ PASS | mobile-chrome | verifies 'Request an account' link route exists | 1.13s |
| ✅ PASS | chromium | displays brand panel on desktop viewport | 0.78s |
| ⚪ SKIP | mobile-chrome | displays brand panel on desktop viewport | 0.86s |
| ✅ PASS | chromium | collapses brand panel and shows logo on mobile screens | 0.94s |
| ✅ PASS | mobile-chrome | collapses brand panel and shows logo on mobile screens | 1.04s |
| ✅ PASS | chromium | shows errors for empty fields upon submission | 1.06s |
| ✅ PASS | mobile-chrome | shows errors for empty fields upon submission | 1.42s |
| ✅ PASS | chromium | validates Employee ID pattern (must match CDRRMO-0000) | 1.21s |
| ✅ PASS | mobile-chrome | validates Employee ID pattern (must match CDRRMO-0000) | 1.47s |
| ✅ PASS | chromium | validates password matching | 1.17s |
| ✅ PASS | mobile-chrome | validates password matching | 1.25s |
| ✅ PASS | chromium | toggles visibility for both password inputs | 1.14s |
| ✅ PASS | mobile-chrome | toggles visibility for both password inputs | 1.27s |
| ✅ PASS | chromium | restricts roles to only requestable roles (CDRRMO and IT Staff) | 1.01s |
| ✅ PASS | mobile-chrome | restricts roles to only requestable roles (CDRRMO and IT Staff) | 0.83s |
| ✅ PASS | chromium | submits account request successfully and renders 'Request received' confirmation | 1.31s |
| ✅ PASS | mobile-chrome | submits account request successfully and renders 'Request received' confirmation | 1.69s |
| ✅ PASS | chromium | redirects protected routes to /login when signed out | 1.41s |
| ✅ PASS | mobile-chrome | redirects protected routes to /login when signed out | 1.55s |
| ✅ PASS | chromium | allows unauthenticated access to public routes | 1.59s |
| ✅ PASS | mobile-chrome | allows unauthenticated access to public routes | 1.54s |
| ✅ PASS | chromium | redirects authenticated users away from public auth pages to /dashboard | 3.97s |
| ✅ PASS | mobile-chrome | redirects authenticated users away from public auth pages to /dashboard | 4.19s |
| ✅ PASS | chromium | displays 403 page when non-admin accesses restricted route and links back to dashboard | 2.67s |
| ✅ PASS | mobile-chrome | displays 403 page when non-admin accesses restricted route and links back to dashboard | 2.15s |
| ✅ PASS | chromium | displays 404 page for non-existent route with working link home | 1.17s |
| ✅ PASS | mobile-chrome | displays 404 page for non-existent route with working link home | 1.28s |

---

## 3. Detected Defects & Investigation Logs

> 🎉 **All automated tests passed successfully.** No defects detected.

---

## 4. How to Inspect Evidence
- Interactive HTML report with screenshots & traces: `npx playwright show-report`
- Traces & videos located in: `test-results/`
