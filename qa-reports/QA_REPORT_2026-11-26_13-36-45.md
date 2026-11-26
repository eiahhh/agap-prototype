# 📋 AGAP Automated QA Execution Report

**Generated on:** `2026-11-26T05:36:45.212Z`  
**Application:** AGAP (Alert & Guidance Portal - CDRRMO Dasmariñas City)  
**Environment:** Next.js Local Dev Server (`http://localhost:3000`)  

---

## 1. Executive Summary

| Total Executed | Passed | Failed (Defects Found) | Skipped | Pass Rate |
| :---: | :---: | :---: | :---: | :---: |
| **80** | **77** | **0** | **3** | **96.3%** |

---

## 2. Test Execution Matrix

| Status | Project / Browser | Test Scenario | Duration |
| :---: | :--- | :--- | :---: |
| ✅ PASS | chromium | unauthenticated visitor navigating to /dashboard/requests is redirected to /login | 2.17s |
| ✅ PASS | mobile-chrome | unauthenticated visitor navigating to /dashboard/requests is redirected to /login | 7.39s |
| ✅ PASS | chromium | non-super-admin user (CDRRMO) is redirected from /dashboard/requests to /unauthorized | 3.69s |
| ✅ PASS | mobile-chrome | non-super-admin user (CDRRMO) is redirected from /dashboard/requests to /unauthorized | 3.12s |
| ✅ PASS | chromium | non-super-admin user (IT Staff) is redirected from /dashboard/requests to /unauthorized | 8.79s |
| ✅ PASS | mobile-chrome | non-super-admin user (IT Staff) is redirected from /dashboard/requests to /unauthorized | 8.65s |
| ✅ PASS | chromium | super admin sees 'Review account requests' link and can access /dashboard/requests | 2.35s |
| ✅ PASS | mobile-chrome | super admin sees 'Review account requests' link and can access /dashboard/requests | 6.20s |
| ✅ PASS | chromium | displays page header, description, and 'Back to dashboard' link | 14.21s |
| ✅ PASS | mobile-chrome | displays page header, description, and 'Back to dashboard' link | 6.58s |
| ✅ PASS | chromium | submits an account request via /register and Super Admin approves it | 10.53s |
| ✅ PASS | mobile-chrome | submits an account request via /register and Super Admin approves it | 3.66s |
| ✅ PASS | chromium | submits an account request via /register and Super Admin rejects it | 3.56s |
| ✅ PASS | mobile-chrome | submits an account request via /register and Super Admin rejects it | 4.35s |
| ✅ PASS | chromium | renders personnel header, greeting, and coming soon placeholder | 2.26s |
| ✅ PASS | mobile-chrome | renders personnel header, greeting, and coming soon placeholder | 2.56s |
| ✅ PASS | chromium | renders IT staff header, greeting, and maintenance placeholder | 1.98s |
| ✅ PASS | mobile-chrome | renders IT staff header, greeting, and maintenance placeholder | 1.92s |
| ✅ PASS | chromium | renders Super Admin header, pending requests card, and navigation links | 2.75s |
| ✅ PASS | mobile-chrome | renders Super Admin header, pending requests card, and navigation links | 3.25s |
| ✅ PASS | chromium | displays brand panel and marketing details on desktop viewport | 0.93s |
| ⚪ SKIP | mobile-chrome | displays brand panel and marketing details on desktop viewport | 1.03s |
| ✅ PASS | chromium | collapses brand panel and shows logo on mobile screens | 0.91s |
| ✅ PASS | mobile-chrome | collapses brand panel and shows logo on mobile screens | 1.10s |
| ✅ PASS | chromium | shows errors when submitting empty form and marks fields invalid | 1.05s |
| ✅ PASS | mobile-chrome | shows errors when submitting empty form and marks fields invalid | 1.15s |
| ✅ PASS | chromium | validates invalid email format | 0.88s |
| ✅ PASS | mobile-chrome | validates invalid email format | 3.72s |
| ✅ PASS | chromium | validates Employee ID pattern (must match CDRRMO-0000) | 1.01s |
| ✅ PASS | mobile-chrome | validates Employee ID pattern (must match CDRRMO-0000) | 1.26s |
| ✅ PASS | chromium | preserves typed email value when Employee ID has an error | 0.98s |
| ✅ PASS | mobile-chrome | preserves typed email value when Employee ID has an error | 1.47s |
| ✅ PASS | chromium | navigates back to sign in page via 'Back to sign in' link | 1.14s |
| ✅ PASS | mobile-chrome | navigates back to sign in page via 'Back to sign in' link | 1.56s |
| ✅ PASS | chromium | submits valid reset request and displays 'Request received' confirmation | 1.46s |
| ✅ PASS | mobile-chrome | submits valid reset request and displays 'Request received' confirmation | 1.95s |
| ✅ PASS | chromium | visiting '/' redirects to '/login' | 0.94s |
| ✅ PASS | mobile-chrome | visiting '/' redirects to '/login' | 1.04s |
| ✅ PASS | chromium | displays brand panel and marketing details on desktop viewport | 1.01s |
| ⚪ SKIP | mobile-chrome | displays brand panel and marketing details on desktop viewport | 0.98s |
| ✅ PASS | chromium | displays mobile logo and hides brand panel on mobile screens | 0.94s |
| ✅ PASS | mobile-chrome | displays mobile logo and hides brand panel on mobile screens | 1.09s |
| ✅ PASS | chromium | requires email and password inputs | 0.99s |
| ✅ PASS | mobile-chrome | requires email and password inputs | 1.21s |
| ✅ PASS | chromium | toggles password visibility between masked and plain text | 1.13s |
| ✅ PASS | mobile-chrome | toggles password visibility between masked and plain text | 1.13s |
| ✅ PASS | chromium | toggles the 'Keep me signed in' checkbox | 1.24s |
| ✅ PASS | mobile-chrome | toggles the 'Keep me signed in' checkbox | 1.13s |
| ✅ PASS | chromium | shows 'Signing in…' state during form submission | 1.40s |
| ✅ PASS | mobile-chrome | shows 'Signing in…' state during form submission | 1.07s |
| ✅ PASS | chromium | verifies 'Forgot password?' link route exists | 1.82s |
| ✅ PASS | mobile-chrome | verifies 'Forgot password?' link route exists | 1.25s |
| ✅ PASS | chromium | verifies 'Request an account' link route exists | 1.52s |
| ✅ PASS | mobile-chrome | verifies 'Request an account' link route exists | 1.40s |
| ✅ PASS | chromium | displays brand panel on desktop viewport | 1.17s |
| ⚪ SKIP | mobile-chrome | displays brand panel on desktop viewport | 1.15s |
| ✅ PASS | chromium | collapses brand panel and shows logo on mobile screens | 1.14s |
| ✅ PASS | mobile-chrome | collapses brand panel and shows logo on mobile screens | 1.07s |
| ✅ PASS | chromium | shows errors for empty fields upon submission | 1.18s |
| ✅ PASS | mobile-chrome | shows errors for empty fields upon submission | 1.52s |
| ✅ PASS | chromium | validates Employee ID pattern (must match CDRRMO-0000) | 1.40s |
| ✅ PASS | mobile-chrome | validates Employee ID pattern (must match CDRRMO-0000) | 1.72s |
| ✅ PASS | chromium | validates password matching | 1.04s |
| ✅ PASS | mobile-chrome | validates password matching | 1.40s |
| ✅ PASS | chromium | toggles visibility for both password inputs | 0.91s |
| ✅ PASS | mobile-chrome | toggles visibility for both password inputs | 1.32s |
| ✅ PASS | chromium | restricts roles to only requestable roles (CDRRMO and IT Staff) | 0.98s |
| ✅ PASS | mobile-chrome | restricts roles to only requestable roles (CDRRMO and IT Staff) | 1.14s |
| ✅ PASS | chromium | submits account request successfully and renders 'Request received' confirmation | 1.56s |
| ✅ PASS | mobile-chrome | submits account request successfully and renders 'Request received' confirmation | 1.95s |
| ✅ PASS | chromium | redirects protected routes to /login when signed out | 1.37s |
| ✅ PASS | mobile-chrome | redirects protected routes to /login when signed out | 1.85s |
| ✅ PASS | chromium | allows unauthenticated access to public routes | 4.44s |
| ✅ PASS | mobile-chrome | allows unauthenticated access to public routes | 2.38s |
| ✅ PASS | chromium | redirects authenticated users away from public auth pages to /dashboard | 2.66s |
| ✅ PASS | mobile-chrome | redirects authenticated users away from public auth pages to /dashboard | 3.37s |
| ✅ PASS | chromium | displays 403 page when non-admin accesses restricted route and links back to dashboard | 2.87s |
| ✅ PASS | mobile-chrome | displays 403 page when non-admin accesses restricted route and links back to dashboard | 2.42s |
| ✅ PASS | chromium | displays 404 page for non-existent route with working link home | 1.60s |
| ✅ PASS | mobile-chrome | displays 404 page for non-existent route with working link home | 1.42s |

---

## 3. Detected Defects & Investigation Logs

> 🎉 **All automated tests passed successfully.** No defects detected.

---

## 4. How to Inspect Evidence
- Interactive HTML report with screenshots & traces: `npx playwright show-report`
- Traces & videos located in: `test-results/`
