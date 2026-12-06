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

Replaces the "coming soon" placeholder with a working dashboard for IT Staff, the first page they see after signing in. The layout follows the AGAP Figma frame "IT - DASHBOARD".

**Header**
- "Technical operations / System health", with a badge that reads "All core services online", or "Some services need attention" when errors or slow pages show up.

**System health cards**
- **Uptime:** how long the server has been running and when it started.
- **Response time:** average page load time over the last hour, plus the slowest 5%. It turns red if the slowest 5% take over 1 second.
- **Server errors:** errors in the last 24 hours and where the most recent one happened. It turns red if any happened in the last hour.
- **Failed sign-ins:** how many in the last 24 hours.

**Security**
- **Security events:** 3 failed sign-ins for one email within 15 minutes raises a high alert, and it says if no account uses that email. Permission changes, deactivated accounts and admin password resets are listed to review. Each event opens its entry in the activity log, and "View details" opens the full log.
- **Failed sign-ins:** the last 24 hours, grouped by email, with the number of attempts and the time of the last one. "View all" opens the sign-in log.

**Quick links**
- **Security Logs:** opens the system activity page.
- **System Monitoring and Maintenance:** shown as "Coming soon" until those pages are built.

**Access**
- Only IT Staff see these widgets. CDRRMO and Super Admin accounts each get their own dashboard.
- Tests cover every role, signed-out visitors, and a sign-in that claims the IT Staff role for someone else's account.

**Notes**
- Health data is kept in memory and resets when the server restarts.
- The Figma frame puts navigation in a left sidebar. The app keeps its existing top navigation for now, so the IT links appear as a "Quick links" card instead.
- Branch: `it-staff-dashboard`.
