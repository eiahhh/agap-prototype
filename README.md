# AGAP

Alert & Guidance Portal of CDRRMO Dasmariñas City. Prototype built with Next.js.

## Running locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. Set `SESSION_SECRET` (at least 32 characters) in `.env.local` first.

### Demo accounts

| Role | Email | Password |
|---|---|---|
| Super Administrator | `admin@cdrrmo.gov.ph` | `Admin@2026` |
| CDRRMO Personnel | `cdrrmo@cdrrmo.gov.ph` | `Cdrrmo@2026` |
| CDRRMO Personnel (Head) | `head@cdrrmo.gov.ph` | `Head@2026` |
| IT Staff | `it@cdrrmo.gov.ph` | `ItStaff@2026` |

Accounts live in server memory, so restarting the server resets them.

## IT Staff Dashboard

The first page IT Staff see after signing in (`/dashboard`). It shows the health of the portal, recent security events and shortcuts to their tools.

### System health

| Card | What it shows | Needs attention when |
|---|---|---|
| Uptime | How long the server has been running and when it started | — |
| Server errors | Errors in the last 24 hours and where the latest one happened | Any error in the last hour |
| Response time | Average page load time over the last hour, plus the slowest 5% | The slowest 5% take over 1 second |

How it's measured:

- **Uptime:** recorded when the server starts (`instrumentation.ts`).
- **Server errors:** captured by Next.js `onRequestError` (`instrumentation.ts`).
- **Response time:** `proxy.ts` stamps each request, and `Response_timer` in the root layout records the time once the page has finished streaming.

### Security

- **Recent security alerts:**
  - **High:** 3 or more failed sign-ins for one email within 15 minutes. The alert says when no account uses that email.
  - **Review:** permission changes, deactivated accounts and password resets done by an administrator.
  - Each alert opens its entry in the activity log.
- **Failed sign-ins:** the last 24 hours, grouped by email, with the number of attempts and when the last one was. **View all** opens the sign-in log.

### Quick links

| Link | Goes to |
|---|---|
| Logs | System activity (`/dashboard/activity`) |
| Monitoring | Coming soon |
| Maintenance | Coming soon |

### Access

Every role opens `/dashboard`, but each sees only its own view. CDRRMO and Super Admin accounts never see the IT Staff widgets. A session that claims the IT Staff role for another account is sent back to login.

### Files

| Path | Purpose |
|---|---|
| `components/dashboard/it_staff_view.tsx` | The dashboard view |
| `components/it/` | Health cards, security widgets, quick links, response timer |
| `lib/it/system_health.ts` | Uptime, error and response time store |
| `lib/it/security.ts` | Alerts and failed sign-in grouping |
| `lib/it/overview.ts` | Reads everything at one moment for the view |
| `instrumentation.ts` | Server start time and error capture |

### Tests

```bash
npx vitest run tests/it_staff_health.test.tsx tests/it_staff_security.test.tsx tests/it_staff_dashboard.test.tsx tests/it_staff_access.test.tsx
```

### Try it

1. Sign in as `it@cdrrmo.gov.ph` / `ItStaff@2026`.
2. To trigger a high alert, sign out and enter a wrong password three times for any email, then sign back in as IT Staff.

### Limits

- Health data is kept in memory and resets when the server restarts. Replace it with a monitoring service before production.
- In `npm run dev`, the first load of each page includes build time, so response time can show "Needs attention" until pages are warm.
