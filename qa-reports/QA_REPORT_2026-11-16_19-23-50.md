# 📋 AGAP Automated QA Execution Report

**Generated on:** `2026-11-16T11:23:50.805Z`  
**Application:** AGAP (Alert & Guidance Portal - CDRRMO Dasmariñas City)  
**Environment:** Next.js Local Dev Server (`http://localhost:3000`)  

---

## 1. Executive Summary

| Total Executed | Passed | Failed (Defects Found) | Skipped | Pass Rate |
| :---: | :---: | :---: | :---: | :---: |
| **18** | **7** | **10** | **1** | **38.9%** |

---

## 2. Test Execution Matrix

| Status | Project / Browser | Test Scenario | Duration |
| :---: | :--- | :--- | :---: |
| ✅ PASS | chromium | visiting '/' redirects to '/login' | 3.42s |
| ✅ PASS | mobile-chrome | visiting '/' redirects to '/login' | 1.63s |
| ✅ PASS | chromium | displays brand panel and marketing details on desktop viewport | 3.45s |
| ⚪ SKIP | mobile-chrome | displays brand panel and marketing details on desktop viewport | 1.10s |
| ✅ PASS | chromium | displays mobile logo and hides brand panel on mobile screens | 3.40s |
| ✅ PASS | mobile-chrome | displays mobile logo and hides brand panel on mobile screens | 1.14s |
| ❌ FAIL | chromium | requires email and password inputs | 3.45s |
| ❌ FAIL | mobile-chrome | requires email and password inputs | 1.41s |
| ❌ FAIL | chromium | toggles password visibility between masked and plain text | 3.45s |
| ❌ FAIL | mobile-chrome | toggles password visibility between masked and plain text | 1.73s |
| ✅ PASS | chromium | toggles the 'Keep me signed in' checkbox | 3.56s |
| ✅ PASS | mobile-chrome | toggles the 'Keep me signed in' checkbox | 1.16s |
| ❌ FAIL | chromium | shows 'Signing in…' state during form submission | 1.57s |
| ❌ FAIL | mobile-chrome | shows 'Signing in…' state during form submission | 1.30s |
| ❌ FAIL | chromium | verifies 'Forgot password?' link route exists | 1.85s |
| ❌ FAIL | mobile-chrome | verifies 'Forgot password?' link route exists | 1.53s |
| ❌ FAIL | chromium | verifies 'Request an account' link route exists | 1.86s |
| ❌ FAIL | mobile-chrome | verifies 'Request an account' link route exists | 1.40s |

---

## 3. Detected Defects & Investigation Logs

> ⚠️ **10 test failure(s) detected.** See details below for developer investigation:

### Defect #1: requires email and password inputs (chromium)
- **Duration:** 3.45s
- **Error Output / Trace:**
```text
Error: [2mexpect([22m[31mlocator[39m[2m).[22mtoHaveAttribute[2m([22m[32mexpected[39m[2m)[22m failed

Locator: getByLabel('Password')
Expected: [32m""[39m
Error: strict mode violation: getByLabel('Password') resolved to 2 elements:
    1) <input value="" required="" id="password" type="password" name="password" autocomplete="current-password" placeholder="Enter your password" class="pr-[62px] h-[43.6px] w-full rounded-[10px] border-[0.8px] border-agap-line bg-agap-field px-[13px] text-xs font-medium text-agap-ink outline-none transition placeholder:text-agap-ink/50 focus:border-agap-700 focus:ring-2 focus:ring-agap-700/15 "/> aka getByRole('textbox', { name: 'Password' })
    2) <button type="button" aria-label="Show password" class="absolute inset-y-0 right-[13px] text-[10px] font-semibold leading-[15px] text-agap-700 underline">Show</button> aka getByRole('button', { name: 'Show password' })

Call log:
[2m  - Expect "toHaveAttribute" getByLabel('Password') with timeout 5000ms[22m
[2m  - waiting for getByLabel('Password')[22m

```

### Defect #2: requires email and password inputs (mobile-chrome)
- **Duration:** 1.41s
- **Error Output / Trace:**
```text
Error: [2mexpect([22m[31mlocator[39m[2m).[22mtoHaveAttribute[2m([22m[32mexpected[39m[2m)[22m failed

Locator: getByLabel('Password')
Expected: [32m""[39m
Error: strict mode violation: getByLabel('Password') resolved to 2 elements:
    1) <input value="" required="" id="password" type="password" name="password" autocomplete="current-password" placeholder="Enter your password" class="pr-[62px] h-[43.6px] w-full rounded-[10px] border-[0.8px] border-agap-line bg-agap-field px-[13px] text-xs font-medium text-agap-ink outline-none transition placeholder:text-agap-ink/50 focus:border-agap-700 focus:ring-2 focus:ring-agap-700/15 "/> aka getByRole('textbox', { name: 'Password' })
    2) <button type="button" aria-label="Show password" class="absolute inset-y-0 right-[13px] text-[10px] font-semibold leading-[15px] text-agap-700 underline">Show</button> aka getByRole('button', { name: 'Show password' })

Call log:
[2m  - Expect "toHaveAttribute" getByLabel('Password') with timeout 5000ms[22m
[2m  - waiting for getByLabel('Password')[22m

```

### Defect #3: toggles password visibility between masked and plain text (chromium)
- **Duration:** 3.45s
- **Error Output / Trace:**
```text
Error: [2mexpect([22m[31mlocator[39m[2m).[22mtoHaveAttribute[2m([22m[32mexpected[39m[2m)[22m failed

Locator: getByLabel('Password')
Expected: [32m"password"[39m
Error: strict mode violation: getByLabel('Password') resolved to 2 elements:
    1) <input value="" required="" id="password" type="password" name="password" autocomplete="current-password" placeholder="Enter your password" class="pr-[62px] h-[43.6px] w-full rounded-[10px] border-[0.8px] border-agap-line bg-agap-field px-[13px] text-xs font-medium text-agap-ink outline-none transition placeholder:text-agap-ink/50 focus:border-agap-700 focus:ring-2 focus:ring-agap-700/15 "/> aka getByRole('textbox', { name: 'Password' })
    2) <button type="button" aria-label="Show password" class="absolute inset-y-0 right-[13px] text-[10px] font-semibold leading-[15px] text-agap-700 underline">Show</button> aka getByRole('button', { name: 'Show password' })

Call log:
[2m  - Expect "toHaveAttribute" getByLabel('Password') with timeout 5000ms[22m
[2m  - waiting for getByLabel('Password')[22m

```

### Defect #4: toggles password visibility between masked and plain text (mobile-chrome)
- **Duration:** 1.73s
- **Error Output / Trace:**
```text
Error: [2mexpect([22m[31mlocator[39m[2m).[22mtoHaveAttribute[2m([22m[32mexpected[39m[2m)[22m failed

Locator: getByLabel('Password')
Expected: [32m"password"[39m
Error: strict mode violation: getByLabel('Password') resolved to 2 elements:
    1) <input value="" required="" id="password" type="password" name="password" autocomplete="current-password" placeholder="Enter your password" class="pr-[62px] h-[43.6px] w-full rounded-[10px] border-[0.8px] border-agap-line bg-agap-field px-[13px] text-xs font-medium text-agap-ink outline-none transition placeholder:text-agap-ink/50 focus:border-agap-700 focus:ring-2 focus:ring-agap-700/15 "/> aka getByRole('textbox', { name: 'Password' })
    2) <button type="button" aria-label="Show password" class="absolute inset-y-0 right-[13px] text-[10px] font-semibold leading-[15px] text-agap-700 underline">Show</button> aka getByRole('button', { name: 'Show password' })

Call log:
[2m  - Expect "toHaveAttribute" getByLabel('Password') with timeout 5000ms[22m
[2m  - waiting for getByLabel('Password')[22m

```

### Defect #5: shows 'Signing in…' state during form submission (chromium)
- **Duration:** 1.57s
- **Error Output / Trace:**
```text
Error: locator.fill: Error: strict mode violation: getByLabel('Password') resolved to 2 elements:
    1) <input value="" required="" id="password" type="password" name="password" autocomplete="current-password" placeholder="Enter your password" class="pr-[62px] h-[43.6px] w-full rounded-[10px] border-[0.8px] border-agap-line bg-agap-field px-[13px] text-xs font-medium text-agap-ink outline-none transition placeholder:text-agap-ink/50 focus:border-agap-700 focus:ring-2 focus:ring-agap-700/15 "/> aka getByRole('textbox', { name: 'Password' })
    2) <button type="button" aria-label="Show password" class="absolute inset-y-0 right-[13px] text-[10px] font-semibold leading-[15px] text-agap-700 underline">Show</button> aka getByRole('button', { name: 'Show password' })

Call log:
[2m  - waiting for getByLabel('Password')[22m

```

### Defect #6: shows 'Signing in…' state during form submission (mobile-chrome)
- **Duration:** 1.30s
- **Error Output / Trace:**
```text
Error: locator.fill: Error: strict mode violation: getByLabel('Password') resolved to 2 elements:
    1) <input value="" required="" id="password" type="password" name="password" autocomplete="current-password" placeholder="Enter your password" class="pr-[62px] h-[43.6px] w-full rounded-[10px] border-[0.8px] border-agap-line bg-agap-field px-[13px] text-xs font-medium text-agap-ink outline-none transition placeholder:text-agap-ink/50 focus:border-agap-700 focus:ring-2 focus:ring-agap-700/15 "/> aka getByRole('textbox', { name: 'Password' })
    2) <button type="button" aria-label="Show password" class="absolute inset-y-0 right-[13px] text-[10px] font-semibold leading-[15px] text-agap-700 underline">Show</button> aka getByRole('button', { name: 'Show password' })

Call log:
[2m  - waiting for getByLabel('Password')[22m

```

### Defect #7: verifies 'Forgot password?' link route exists (chromium)
- **Duration:** 1.85s
- **Error Output / Trace:**
```text
Error: Route /forgot-password should return 200 OK

[2mexpect([22m[31mreceived[39m[2m).[22mtoBe[2m([22m[32mexpected[39m[2m) // Object.is equality[22m

Expected: [32m200[39m
Received: [31m404[39m
```

### Defect #8: verifies 'Forgot password?' link route exists (mobile-chrome)
- **Duration:** 1.53s
- **Error Output / Trace:**
```text
Error: Route /forgot-password should return 200 OK

[2mexpect([22m[31mreceived[39m[2m).[22mtoBe[2m([22m[32mexpected[39m[2m) // Object.is equality[22m

Expected: [32m200[39m
Received: [31m404[39m
```

### Defect #9: verifies 'Request an account' link route exists (chromium)
- **Duration:** 1.86s
- **Error Output / Trace:**
```text
Error: Route /request-account should return 200 OK

[2mexpect([22m[31mreceived[39m[2m).[22mtoBe[2m([22m[32mexpected[39m[2m) // Object.is equality[22m

Expected: [32m200[39m
Received: [31m404[39m
```

### Defect #10: verifies 'Request an account' link route exists (mobile-chrome)
- **Duration:** 1.40s
- **Error Output / Trace:**
```text
Error: Route /request-account should return 200 OK

[2mexpect([22m[31mreceived[39m[2m).[22mtoBe[2m([22m[32mexpected[39m[2m) // Object.is equality[22m

Expected: [32m200[39m
Received: [31m404[39m
```


---

## 4. How to Inspect Evidence
- Interactive HTML report with screenshots & traces: `npx playwright show-report`
- Traces & videos located in: `test-results/`
