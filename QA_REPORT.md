# 📋 AGAP Automated QA Execution Report

**Generated on:** `2026-11-22T02:50:58.086Z`  
**Application:** AGAP (Alert & Guidance Portal - CDRRMO Dasmariñas City)  
**Environment:** Next.js Local Dev Server (`http://localhost:3000`)  

---

## 1. Executive Summary

| Total Executed | Passed | Failed (Defects Found) | Skipped | Pass Rate |
| :---: | :---: | :---: | :---: | :---: |
| **64** | **61** | **0** | **3** | **95.3%** |

---

## 2. Test Execution Matrix

| Status | Project / Browser | Test Scenario | Duration |
| :---: | :--- | :--- | :---: |
| ✅ PASS | chromium | unauthenticated visitor navigating to /dashboard/requests is redirected to /login | 1.91s |
| ✅ PASS | mobile-chrome | unauthenticated visitor navigating to /dashboard/requests is redirected to /login | 0.72s |
| ✅ PASS | chromium | non-super-admin user (CDRRMO) is redirected from /dashboard/requests to /dashboard | 3.51s |
| ✅ PASS | mobile-chrome | non-super-admin user (CDRRMO) is redirected from /dashboard/requests to /dashboard | 1.74s |
| ✅ PASS | chromium | non-super-admin user (IT Staff) is redirected from /dashboard/requests to /dashboard | 2.31s |
| ✅ PASS | mobile-chrome | non-super-admin user (IT Staff) is redirected from /dashboard/requests to /dashboard | 1.63s |
| ✅ PASS | chromium | super admin sees 'Review account requests' link and can access /dashboard/requests | 1.88s |
| ✅ PASS | mobile-chrome | super admin sees 'Review account requests' link and can access /dashboard/requests | 1.51s |
| ✅ PASS | chromium | displays page header, description, and 'Back to dashboard' link | 1.29s |
| ✅ PASS | mobile-chrome | displays page header, description, and 'Back to dashboard' link | 1.36s |
| ✅ PASS | chromium | submits an account request via /register and Super Admin approves it | 2.21s |
| ✅ PASS | mobile-chrome | submits an account request via /register and Super Admin approves it | 2.27s |
| ✅ PASS | chromium | submits an account request via /register and Super Admin rejects it | 2.28s |
| ✅ PASS | mobile-chrome | submits an account request via /register and Super Admin rejects it | 2.07s |
| ✅ PASS | chromium | displays brand panel and marketing details on desktop viewport | 0.64s |
| ⚪ SKIP | mobile-chrome | displays brand panel and marketing details on desktop viewport | 0.55s |
| ✅ PASS | chromium | collapses brand panel and shows logo on mobile screens | 0.65s |
| ✅ PASS | mobile-chrome | collapses brand panel and shows logo on mobile screens | 0.57s |
| ✅ PASS | chromium | shows errors when submitting empty form and marks fields invalid | 0.64s |
| ✅ PASS | mobile-chrome | shows errors when submitting empty form and marks fields invalid | 0.75s |
| ✅ PASS | chromium | validates invalid email format | 0.73s |
| ✅ PASS | mobile-chrome | validates invalid email format | 0.75s |
| ✅ PASS | chromium | validates Employee ID pattern (must match CDRRMO-0000) | 0.75s |
| ✅ PASS | mobile-chrome | validates Employee ID pattern (must match CDRRMO-0000) | 0.75s |
| ✅ PASS | chromium | preserves typed email value when Employee ID has an error | 0.71s |
| ✅ PASS | mobile-chrome | preserves typed email value when Employee ID has an error | 0.76s |
| ✅ PASS | chromium | navigates back to sign in page via 'Back to sign in' link | 0.71s |
| ✅ PASS | mobile-chrome | navigates back to sign in page via 'Back to sign in' link | 0.72s |
| ✅ PASS | chromium | submits valid reset request and displays 'Request received' confirmation | 0.94s |
| ✅ PASS | mobile-chrome | submits valid reset request and displays 'Request received' confirmation | 0.96s |
| ✅ PASS | chromium | visiting '/' redirects to '/login' | 0.65s |
| ✅ PASS | mobile-chrome | visiting '/' redirects to '/login' | 0.69s |
| ✅ PASS | chromium | displays brand panel and marketing details on desktop viewport | 0.68s |
| ⚪ SKIP | mobile-chrome | displays brand panel and marketing details on desktop viewport | 0.52s |
| ✅ PASS | chromium | displays mobile logo and hides brand panel on mobile screens | 0.60s |
| ✅ PASS | mobile-chrome | displays mobile logo and hides brand panel on mobile screens | 0.58s |
| ✅ PASS | chromium | requires email and password inputs | 0.51s |
| ✅ PASS | mobile-chrome | requires email and password inputs | 0.57s |
| ✅ PASS | chromium | toggles password visibility between masked and plain text | 0.68s |
| ✅ PASS | mobile-chrome | toggles password visibility between masked and plain text | 0.70s |
| ✅ PASS | chromium | toggles the 'Keep me signed in' checkbox | 0.62s |
| ✅ PASS | mobile-chrome | toggles the 'Keep me signed in' checkbox | 0.70s |
| ✅ PASS | chromium | shows 'Signing in…' state during form submission | 0.67s |
| ✅ PASS | mobile-chrome | shows 'Signing in…' state during form submission | 0.70s |
| ✅ PASS | chromium | verifies 'Forgot password?' link route exists | 0.72s |
| ✅ PASS | mobile-chrome | verifies 'Forgot password?' link route exists | 0.75s |
| ✅ PASS | chromium | verifies 'Request an account' link route exists | 0.82s |
| ✅ PASS | mobile-chrome | verifies 'Request an account' link route exists | 0.81s |
| ✅ PASS | chromium | displays brand panel on desktop viewport | 0.68s |
| ⚪ SKIP | mobile-chrome | displays brand panel on desktop viewport | 0.61s |
| ✅ PASS | chromium | collapses brand panel and shows logo on mobile screens | 0.59s |
| ✅ PASS | mobile-chrome | collapses brand panel and shows logo on mobile screens | 0.65s |
| ✅ PASS | chromium | shows errors for empty fields upon submission | 0.81s |
| ✅ PASS | mobile-chrome | shows errors for empty fields upon submission | 0.78s |
| ✅ PASS | chromium | validates Employee ID pattern (must match CDRRMO-0000) | 0.89s |
| ✅ PASS | mobile-chrome | validates Employee ID pattern (must match CDRRMO-0000) | 0.93s |
| ✅ PASS | chromium | validates password matching | 0.69s |
| ✅ PASS | mobile-chrome | validates password matching | 0.76s |
| ✅ PASS | chromium | toggles visibility for both password inputs | 0.68s |
| ✅ PASS | mobile-chrome | toggles visibility for both password inputs | 0.70s |
| ✅ PASS | chromium | restricts roles to only requestable roles (CDRRMO and IT Staff) | 0.52s |
| ✅ PASS | mobile-chrome | restricts roles to only requestable roles (CDRRMO and IT Staff) | 0.62s |
| ✅ PASS | chromium | submits account request successfully and renders 'Request received' confirmation | 0.76s |
| ✅ PASS | mobile-chrome | submits account request successfully and renders 'Request received' confirmation | 0.84s |

---

## 3. Detected Defects & Investigation Logs

> 🎉 **All automated tests passed successfully.** No defects detected.

---

## 4. How to Inspect Evidence
- Interactive HTML report with screenshots & traces: `npx playwright show-report`
- Traces & videos located in: `test-results/`
