# 📋 AGAP Automated QA Execution Report

**Generated on:** `2026-11-22T03:21:51.581Z`  
**Application:** AGAP (Alert & Guidance Portal - CDRRMO Dasmariñas City)  
**Environment:** Next.js Local Dev Server (`http://localhost:3000`)  

---

## 1. Executive Summary

| Total Executed | Passed | Failed (Defects Found) | Skipped | Pass Rate |
| :---: | :---: | :---: | :---: | :---: |
| **70** | **67** | **0** | **3** | **95.7%** |

---

## 2. Test Execution Matrix

| Status | Project / Browser | Test Scenario | Duration |
| :---: | :--- | :--- | :---: |
| ✅ PASS | chromium | unauthenticated visitor navigating to /dashboard/requests is redirected to /login | 2.13s |
| ✅ PASS | mobile-chrome | unauthenticated visitor navigating to /dashboard/requests is redirected to /login | 2.24s |
| ✅ PASS | chromium | non-super-admin user (CDRRMO) is redirected from /dashboard/requests to /dashboard | 4.40s |
| ✅ PASS | mobile-chrome | non-super-admin user (CDRRMO) is redirected from /dashboard/requests to /dashboard | 2.40s |
| ✅ PASS | chromium | non-super-admin user (IT Staff) is redirected from /dashboard/requests to /dashboard | 2.92s |
| ✅ PASS | mobile-chrome | non-super-admin user (IT Staff) is redirected from /dashboard/requests to /dashboard | 2.10s |
| ✅ PASS | chromium | super admin sees 'Review account requests' link and can access /dashboard/requests | 2.34s |
| ✅ PASS | mobile-chrome | super admin sees 'Review account requests' link and can access /dashboard/requests | 2.40s |
| ✅ PASS | chromium | displays page header, description, and 'Back to dashboard' link | 2.57s |
| ✅ PASS | mobile-chrome | displays page header, description, and 'Back to dashboard' link | 1.96s |
| ✅ PASS | chromium | submits an account request via /register and Super Admin approves it | 3.06s |
| ✅ PASS | mobile-chrome | submits an account request via /register and Super Admin approves it | 2.59s |
| ✅ PASS | chromium | submits an account request via /register and Super Admin rejects it | 2.98s |
| ✅ PASS | mobile-chrome | submits an account request via /register and Super Admin rejects it | 3.47s |
| ✅ PASS | chromium | renders personnel header, greeting, and coming soon placeholder | 1.45s |
| ✅ PASS | mobile-chrome | renders personnel header, greeting, and coming soon placeholder | 1.89s |
| ✅ PASS | chromium | renders IT staff header, greeting, and maintenance placeholder | 1.60s |
| ✅ PASS | mobile-chrome | renders IT staff header, greeting, and maintenance placeholder | 1.58s |
| ✅ PASS | chromium | renders Super Admin header, pending requests card, and navigation links | 2.49s |
| ✅ PASS | mobile-chrome | renders Super Admin header, pending requests card, and navigation links | 2.62s |
| ✅ PASS | chromium | displays brand panel and marketing details on desktop viewport | 0.87s |
| ⚪ SKIP | mobile-chrome | displays brand panel and marketing details on desktop viewport | 0.81s |
| ✅ PASS | chromium | collapses brand panel and shows logo on mobile screens | 0.81s |
| ✅ PASS | mobile-chrome | collapses brand panel and shows logo on mobile screens | 1.08s |
| ✅ PASS | chromium | shows errors when submitting empty form and marks fields invalid | 0.87s |
| ✅ PASS | mobile-chrome | shows errors when submitting empty form and marks fields invalid | 1.07s |
| ✅ PASS | chromium | validates invalid email format | 0.96s |
| ✅ PASS | mobile-chrome | validates invalid email format | 1.19s |
| ✅ PASS | chromium | validates Employee ID pattern (must match CDRRMO-0000) | 0.91s |
| ✅ PASS | mobile-chrome | validates Employee ID pattern (must match CDRRMO-0000) | 10.22s |
| ✅ PASS | chromium | preserves typed email value when Employee ID has an error | 0.94s |
| ✅ PASS | mobile-chrome | preserves typed email value when Employee ID has an error | 9.99s |
| ✅ PASS | chromium | navigates back to sign in page via 'Back to sign in' link | 0.93s |
| ✅ PASS | mobile-chrome | navigates back to sign in page via 'Back to sign in' link | 21.27s |
| ✅ PASS | chromium | submits valid reset request and displays 'Request received' confirmation | 1.30s |
| ✅ PASS | mobile-chrome | submits valid reset request and displays 'Request received' confirmation | 24.61s |
| ✅ PASS | chromium | visiting '/' redirects to '/login' | 0.95s |
| ✅ PASS | mobile-chrome | visiting '/' redirects to '/login' | 11.62s |
| ✅ PASS | chromium | displays brand panel and marketing details on desktop viewport | 0.74s |
| ⚪ SKIP | mobile-chrome | displays brand panel and marketing details on desktop viewport | 7.10s |
| ✅ PASS | chromium | displays mobile logo and hides brand panel on mobile screens | 0.75s |
| ✅ PASS | mobile-chrome | displays mobile logo and hides brand panel on mobile screens | 9.47s |
| ✅ PASS | chromium | requires email and password inputs | 0.71s |
| ✅ PASS | mobile-chrome | requires email and password inputs | 6.63s |
| ✅ PASS | chromium | toggles password visibility between masked and plain text | 0.86s |
| ✅ PASS | mobile-chrome | toggles password visibility between masked and plain text | 8.29s |
| ✅ PASS | chromium | toggles the 'Keep me signed in' checkbox | 0.76s |
| ✅ PASS | mobile-chrome | toggles the 'Keep me signed in' checkbox | 6.75s |
| ✅ PASS | chromium | shows 'Signing in…' state during form submission | 0.87s |
| ✅ PASS | mobile-chrome | shows 'Signing in…' state during form submission | 6.68s |
| ✅ PASS | chromium | verifies 'Forgot password?' link route exists | 1.00s |
| ✅ PASS | mobile-chrome | verifies 'Forgot password?' link route exists | 8.63s |
| ✅ PASS | chromium | verifies 'Request an account' link route exists | 1.01s |
| ✅ PASS | mobile-chrome | verifies 'Request an account' link route exists | 13.65s |
| ✅ PASS | chromium | displays brand panel on desktop viewport | 0.85s |
| ⚪ SKIP | mobile-chrome | displays brand panel on desktop viewport | 12.99s |
| ✅ PASS | chromium | collapses brand panel and shows logo on mobile screens | 0.76s |
| ✅ PASS | mobile-chrome | collapses brand panel and shows logo on mobile screens | 11.02s |
| ✅ PASS | chromium | shows errors for empty fields upon submission | 0.96s |
| ✅ PASS | mobile-chrome | shows errors for empty fields upon submission | 15.85s |
| ✅ PASS | chromium | validates Employee ID pattern (must match CDRRMO-0000) | 1.17s |
| ✅ PASS | mobile-chrome | validates Employee ID pattern (must match CDRRMO-0000) | 16.46s |
| ✅ PASS | chromium | validates password matching | 1.00s |
| ✅ PASS | mobile-chrome | validates password matching | 11.90s |
| ✅ PASS | chromium | toggles visibility for both password inputs | 0.88s |
| ✅ PASS | mobile-chrome | toggles visibility for both password inputs | 2.56s |
| ✅ PASS | chromium | restricts roles to only requestable roles (CDRRMO and IT Staff) | 0.71s |
| ✅ PASS | mobile-chrome | restricts roles to only requestable roles (CDRRMO and IT Staff) | 0.90s |
| ✅ PASS | chromium | submits account request successfully and renders 'Request received' confirmation | 1.37s |
| ✅ PASS | mobile-chrome | submits account request successfully and renders 'Request received' confirmation | 1.23s |

---

## 3. Detected Defects & Investigation Logs

> 🎉 **All automated tests passed successfully.** No defects detected.

---

## 4. How to Inspect Evidence
- Interactive HTML report with screenshots & traces: `npx playwright show-report`
- Traces & videos located in: `test-results/`
