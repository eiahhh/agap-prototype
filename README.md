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

Replaces the "coming soon" placeholder with a working dashboard for IT Staff, the first page they see after signing in.

**System health**
- **Uptime:** how long the server has been running and when it started.
- **Server errors:** errors in the last 24 hours and where the most recent one happened. The card turns red if any happened in the last hour.
- **Response time:** average page load time over the last hour, plus the slowest 5%. It turns red if the slowest 5% take over 1 second.

**Security**
- **Recent security alerts:** 3 failed sign-ins for one email within 15 minutes raises a high alert, and it says if no account uses that email. Permission changes, deactivated accounts and admin password resets are listed to review. Each alert opens its entry in the activity log.
- **Failed sign-ins:** the last 24 hours, grouped by email, with the number of attempts and the time of the last one. It links to the full sign-in log.

**Quick links**
- **Logs:** opens the system activity page.
- **Monitoring and Maintenance:** shown as "Coming soon" until those pages are built.

**Access**
- Only IT Staff see these widgets. CDRRMO and Super Admin accounts each get their own dashboard.
- Tests cover every role, signed-out visitors, and a sign-in that claims the IT Staff role for someone else's account.

**Notes**
- Health data is kept in memory and resets when the server restarts.
- Branch: `it-staff-dashboard`.
