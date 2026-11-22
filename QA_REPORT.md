# 📋 AGAP Automated QA Execution Report

**Generated on:** `2026-11-22T02:25:44.544Z`  
**Application:** AGAP (Alert & Guidance Portal - CDRRMO Dasmariñas City)  
**Environment:** Next.js Local Dev Server (`http://localhost:3000`)  

---

## 1. Executive Summary

| Total Executed | Passed | Failed (Defects Found) | Skipped | Pass Rate |
| :---: | :---: | :---: | :---: | :---: |
| **50** | **47** | **0** | **3** | **94.0%** |

---

## 2. Test Execution Matrix

| Status | Project / Browser | Test Scenario | Duration |
| :---: | :--- | :--- | :---: |
| ✅ PASS | chromium | displays brand panel and marketing details on desktop viewport | 2.47s |
| ⚪ SKIP | mobile-chrome | displays brand panel and marketing details on desktop viewport | 1.66s |
| ✅ PASS | chromium | collapses brand panel and shows logo on mobile screens | 2.44s |
| ✅ PASS | mobile-chrome | collapses brand panel and shows logo on mobile screens | 1.57s |
| ✅ PASS | chromium | shows errors when submitting empty form and marks fields invalid | 3.58s |
| ✅ PASS | mobile-chrome | shows errors when submitting empty form and marks fields invalid | 1.73s |
| ✅ PASS | chromium | validates invalid email format | 3.47s |
| ✅ PASS | mobile-chrome | validates invalid email format | 1.73s |
| ✅ PASS | chromium | validates Employee ID pattern (must match CDRRMO-0000) | 2.84s |
| ✅ PASS | mobile-chrome | validates Employee ID pattern (must match CDRRMO-0000) | 1.78s |
| ✅ PASS | chromium | preserves typed email value when Employee ID has an error | 3.48s |
| ✅ PASS | mobile-chrome | preserves typed email value when Employee ID has an error | 1.53s |
| ✅ PASS | chromium | navigates back to sign in page via 'Back to sign in' link | 2.83s |
| ✅ PASS | mobile-chrome | navigates back to sign in page via 'Back to sign in' link | 2.38s |
| ✅ PASS | chromium | submits valid reset request and displays 'Request received' confirmation | 2.63s |
| ✅ PASS | mobile-chrome | submits valid reset request and displays 'Request received' confirmation | 3.19s |
| ✅ PASS | chromium | visiting '/' redirects to '/login' | 1.98s |
| ✅ PASS | mobile-chrome | visiting '/' redirects to '/login' | 1.58s |
| ✅ PASS | chromium | displays brand panel and marketing details on desktop viewport | 1.53s |
| ⚪ SKIP | mobile-chrome | displays brand panel and marketing details on desktop viewport | 1.58s |
| ✅ PASS | chromium | displays mobile logo and hides brand panel on mobile screens | 1.71s |
| ✅ PASS | mobile-chrome | displays mobile logo and hides brand panel on mobile screens | 1.68s |
| ✅ PASS | chromium | requires email and password inputs | 1.48s |
| ✅ PASS | mobile-chrome | requires email and password inputs | 1.65s |
| ✅ PASS | chromium | toggles password visibility between masked and plain text | 1.72s |
| ✅ PASS | mobile-chrome | toggles password visibility between masked and plain text | 1.73s |
| ✅ PASS | chromium | toggles the 'Keep me signed in' checkbox | 1.80s |
| ✅ PASS | mobile-chrome | toggles the 'Keep me signed in' checkbox | 1.61s |
| ✅ PASS | chromium | shows 'Signing in…' state during form submission | 1.71s |
| ✅ PASS | mobile-chrome | shows 'Signing in…' state during form submission | 1.49s |
| ✅ PASS | chromium | verifies 'Forgot password?' link route exists | 1.97s |
| ✅ PASS | mobile-chrome | verifies 'Forgot password?' link route exists | 1.71s |
| ✅ PASS | chromium | verifies 'Request an account' link route exists | 2.21s |
| ✅ PASS | mobile-chrome | verifies 'Request an account' link route exists | 2.26s |
| ✅ PASS | chromium | displays brand panel on desktop viewport | 1.58s |
| ⚪ SKIP | mobile-chrome | displays brand panel on desktop viewport | 1.62s |
| ✅ PASS | chromium | collapses brand panel and shows logo on mobile screens | 2.25s |
| ✅ PASS | mobile-chrome | collapses brand panel and shows logo on mobile screens | 1.53s |
| ✅ PASS | chromium | shows errors for empty fields upon submission | 2.58s |
| ✅ PASS | mobile-chrome | shows errors for empty fields upon submission | 2.00s |
| ✅ PASS | chromium | validates Employee ID pattern (must match CDRRMO-0000) | 2.24s |
| ✅ PASS | mobile-chrome | validates Employee ID pattern (must match CDRRMO-0000) | 2.19s |
| ✅ PASS | chromium | validates password matching | 2.49s |
| ✅ PASS | mobile-chrome | validates password matching | 1.85s |
| ✅ PASS | chromium | toggles visibility for both password inputs | 1.82s |
| ✅ PASS | mobile-chrome | toggles visibility for both password inputs | 1.55s |
| ✅ PASS | chromium | restricts roles to only requestable roles (CDRRMO and IT Staff) | 1.63s |
| ✅ PASS | mobile-chrome | restricts roles to only requestable roles (CDRRMO and IT Staff) | 1.39s |
| ✅ PASS | chromium | submits account request successfully and renders 'Request received' confirmation | 1.05s |
| ✅ PASS | mobile-chrome | submits account request successfully and renders 'Request received' confirmation | 1.32s |

---

## 3. Detected Defects & Investigation Logs

> 🎉 **All automated tests passed successfully.** No defects detected.

---

## 4. How to Inspect Evidence
- Interactive HTML report with screenshots & traces: `npx playwright show-report`
- Traces & videos located in: `test-results/`
