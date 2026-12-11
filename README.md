# AGAP

Alert & Guidance Portal of CDRRMO Dasmariñas City. Prototype built with Next.js.

## Running locally

```bash
npm install
npm run db:migrate   # creates the tables
npm run db:seed      # adds the demo accounts and permissions (only what is missing), and fetches the weather
npm run db:seed -- --samples   # also adds sample announcements and notifications, for a local demo
npm run dev
```

Open http://localhost:3000. Set these in `.env.local` first:

- `SESSION_SECRET`: at least 32 characters.
- `DATABASE_URL`: the Postgres connection string. On Supabase use **Connect → Transaction pooler** (port 6543). The session pooler (port 5432) allows only 15 connections and runs out once several server instances are up. The direct `db.<project>.supabase.co` host is IPv6 only and won't resolve on most networks.

All data lives in Postgres: accounts, permissions, sessions, lockouts, announcements, notifications, logs, maintenance mode and backups. Passwords are stored only as salted scrypt hashes. Tests run against an in-process Postgres (PGlite) with the same migrations, so they need no database.

## Live weather (Dasmariñas)

Weather comes from [Open-Meteo](https://open-meteo.com) (free, no API key) for six points across Dasmariñas: Zone I (Poblacion), Salitran II, Burol Main, Paliparan III, Sampaloc IV and Langkaan II.

- A Vercel Schedule calls `/api/weather/refresh` every 15 minutes, so readings are never more than 30 minutes apart even when nobody has the app open (the paper's Data Freshness requirement; the free plan can delay a run by up to 15 minutes). It only runs with the project's `CRON_SECRET`.
- Pages also fetch when the last fetch is over 10 minutes old (2 minutes after a failure), so readings are at most 10 minutes old while anyone is using the app. A guaranteed 10 minutes during warnings with nobody signed in needs the Pro plan's shorter schedules.
- Each fetch is saved in `weather_readings` (kept 2 days) and updates one row per day in `weather_days`, the long-term history. A finished day is never rewritten.
- The first fetch backfills the last 31 days from Open-Meteo, so the history starts out real. Days with no saved record are left out, not made up.
- Rainfall warnings and wind signals are estimated from the readings with PAGASA's thresholds (7.5 / 15 / 30 mm per hour; 39 / 62 / 89 / 118 / 185 km/h). PAGASA has no public feed, so the page says to check PAGASA for official warnings.
- If Open-Meteo fails, the last reading stays on screen, marked out of date after an hour. With no reading at all, the pages say the weather is unavailable. System Monitoring shows the weather service as degraded or down.
- Tests use a fake Open-Meteo (`tests/helpers/weather_fixture.ts`) and never call the real one.

### Demo accounts

| Role | Email | Password |
|---|---|---|
| Super Administrator | `admin@cdrrmo.gov.ph` | `Admin@2026` |
| CDRRMO Personnel | `cdrrmo@cdrrmo.gov.ph` | `Cdrrmo@2026` |
| CDRRMO Personnel (Head) | `head@cdrrmo.gov.ph` | `Head@2026` |
| IT Staff | `it@cdrrmo.gov.ph` | `ItStaff@2026` |

These come from `npm run db:seed`.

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
- System Monitoring, Security Logs, User Access and Maintenance, each opening its page.

**Access**
- Only IT Staff see these widgets. CDRRMO and Super Admin accounts each get their own dashboard.
- Tests cover every role, signed-out visitors, and a sign-in that claims the IT Staff role for someone else's account.

**Notes**
- Response times and server errors are kept in memory and reset when the server restarts.
- The Figma frame puts navigation in a left sidebar. The app keeps its existing top navigation for now, so the IT links appear as a "Quick links" card instead.
- Branch: `it-staff-dashboard`.

## System Monitoring

Live status of the services AGAP depends on, at `/dashboard/monitoring`. The layout follows the AGAP Figma frame "IT - SYSTEM MONITORING".

**Services**
- **Web server:** degraded after a server error in the last hour, or when the slowest pages take over 1 second.
- **Database:** queries the real Postgres and times it, and reports its size and open connections.
- **Authentication:** signs and verifies a session token and times it.
- **Weather data service:** down when no readings were ever saved, degraded when the newest is over an hour old or the last fetch failed.
- **Backups:** down when backup storage isn't set up, degraded when the last backup failed, there are none, or the daily one is overdue.
- Each row shows status, latency and uptime over the last 30 days of saved checks.

**Stats**
- Availability, services healthy, average response and open warnings.

**Charts**
- Response time and error rate for the last 24 hours, one bar per hour. Slow hours and hours with errors show in amber.

**Alerts and refresh**
- A red banner shows while any service is down and clears once the next check passes. Degraded services get a note card.
- The page re-runs every check each minute, and "Run health check" runs them on demand.

**Access**
- Needs the "View system health" permission: IT Staff and the Super Admin by default. A "Monitoring" link shows in the nav for those roles, and the IT Staff dashboard's "System Monitoring" quick link opens it.

**Notes**
- Response times, server errors and every check are saved in Postgres (`request_samples`, `server_errors`, `service_checks`), so the numbers survive restarts and every server instance sees the same ones. Samples and errors are kept 7 days, checks 30.
- The IT dashboard's Uptime card counts from the last time the web server or database was down, from the saved checks.
- There is no SMS check: the paper keeps SMS out of scope, so AGAP is web only.
- Branch: `system-monitoring`.

## User Logs

Sign-ins, sign-outs, failed sign-ins and the pages each account opens, at `/dashboard/logs`. Styled after the AGAP Figma frame "IT - SECURITY LOGS".

**Log table**
- One row per event: event badge, account and role, details and time ("Today · 9:42 AM").
- Events: Sign-in, Sign-out, Failed sign-in (wrong password or no account with that email), Page visit and Action (account changes, approvals, exports and the rest of the activity log).
- Page visits are recorded by `proxy.ts` for signed-in users opening protected pages. Prefetches, server actions and reopening the same page within 5 minutes (such as the monitoring page's auto-refresh) don't count.
- Four cards for the last 24 hours: sign-ins, failed sign-ins, page visits and active users.

**Filters**
- User, role, action and a From–To date range (Manila time). They apply right away and are kept in the URL. A range entered backwards is swapped.

**Paging and CSV**
- 25 entries a page.
- "Export CSV" downloads every matching entry (all pages) with the same filters, and the export is logged.

**Access**
- Needs the "View error and security logs" permission: IT Staff and the Super Admin by default. A "User logs" link shows in the nav for those roles. The CSV route checks the permission again.

**Notes**
- Logs are stored in the database and survive restarts.
- IP addresses are shown on the Security Logs page instead, so this table leaves out the Figma frame's IP column.
- Branch: `user-logs`.

## Security Logs

Authentication and access events for IT Staff, at `/dashboard/security`. Built from the AGAP Figma frame "IT - SECURITY LOGS" and its Critical, Warning, Info and Success states.

**What is logged**
- Failed sign-ins, with the email that was typed and the IP address.
- Lockouts: a third failed sign-in within 15 minutes locks the email for 15 minutes, and even the right password is refused while it lasts. A Super Admin's password reset lifts the lock straight away.
- Unauthorized access: a signed-in user sent to `/unauthorized`, with the page they tried. Link prefetches don't count.
- Successful sign-ins, password resets and reset requests, and role permission changes.

**Log table**
- Event with its severity badge, account, IP address, result (Blocked, Account locked, Allowed or Recorded) and time.
- Severity: Critical for lockouts, Warning for failed sign-ins and unauthorized access, Info for password and permission changes, Success for sign-ins.
- IP addresses are partly masked (`112.205.xx.xx`). Local development shows "This computer", and requests without an address show "Unknown".
- Three or more failed sign-ins within 15 minutes from one account or one IP address are tinted and labelled "Repeated".
- Four cards: failed sign-ins in the last 24 hours (with the most from one account), blocked attempts, accounts locked right now and successful sign-ins.

**Filters**
- Search matches the event, account, result or masked IP. Severity chips: All, Critical, Warning, Info and Success. Both are kept in the URL, 25 rows a page.

**Access**
- Needs the "View error and security logs" permission: IT Staff and the Super Admin by default. A "Security" link shows in the nav for those roles, and the IT Staff dashboard's "Security Logs" quick link opens it.

**Notes**
- The IP comes from the `x-forwarded-for` header set by the host's proxy.
- Logs and lockouts are stored in the database and survive restarts.
- Branch: `security-logs`.

## User Access

Who is signed in where, and the actions to sign a session out or lock an account, at `/dashboard/access`. Built from the AGAP Figma frames "IT - USER ACCESS" and "IT - UA (ACTIVE SESSIONS)".

**Access requests**
- An account locked after 3 failed sign-ins (see Security Logs) shows here as "Unlock account after repeated failed sign-ins".
- Approve unlocks it straight away. Deny keeps it locked until someone unlocks it. A request whose 15-minute lock ran out shows as "Lock expired".
- The header shows how many requests are pending.

**Active sessions**
- Every sign-in is kept as a server-side session with its device ("Chrome · Windows"), masked IP address, sign-in time and last activity. Each row shows the user's role and access level ("4 of 10 permissions").
- Revoke signs that session out: the next page they open sends them to the sign-in page. Your own session shows "This session" instead, so you sign yourself out with Sign out.

**Accounts**
- Every active account with its role, access level, open sessions and status.
- Lock (after a confirm) signs the account out everywhere and blocks sign-in until it is unlocked. Unlock lifts any lock, including one from failed sign-ins.
- Nobody can lock their own account, and only a Super Admin can lock a Super Admin.

**Access**
- Uses the "View error and security logs" permission (IT Staff and the Super Admin by default), so the Figma roles frame's ten permissions stay as they are. An "Access" link shows in the nav for those roles, and the IT Staff dashboard has a "User Access" quick link. Each action checks the permission again.

**Notes**
- The Figma frame's Location column needs an IP location service the prototype doesn't have, so it shows the masked IP address instead, plus a Last active column.
- The Accounts tab isn't in the frames. Without it, a locked account that isn't signed in couldn't be unlocked.
- Sessions, locks and requests are stored in the database, so a restart signs nobody out.
- Branch: `user-access`.

## Maintenance

Maintenance mode, backups and restores for IT Staff at `/dashboard/maintenance`. Built from the AGAP Figma frames "IT - MAINTENANCE", "IT - M (MAINTENANCE MODE)" and "IT - M (TURNED ON)".

**Maintenance mode**
- The switch turns it on after a confirm. The header changes from "System live" to "Maintenance mode on", and a banner says who turned it on and when.
- While it is on, everyone without the "Run maintenance tasks" permission (everyone but IT Staff by default) is sent to `/maintenance` from any page, and sign-in refuses them with "AGAP is under maintenance. Only IT Staff can sign in right now."
- `/login` stays open so IT Staff can still sign in. Register and forgot password go to the maintenance screen.
- The message on the maintenance screen is set on the page (up to 280 characters; empty uses a default). It can be updated while maintenance mode is on.
- Once it is off, `/maintenance` sends people back to the portal.

**Backups**
- Every backup is a full SQL dump of the database, gzipped and saved outside it: to a private Vercel Blob store when deployed, to `.backups/` when running locally. Each one records its checksum, tables, rows and size.
- A backup runs every day at 2:00 AM Manila time, and "Run backup now" runs one on demand. The last 14 are kept; older files are deleted from storage.
- The Backups card shows the last backup, where backups are stored, and is "Healthy" when the newest is under 26 hours old. A failed backup shows "Last backup failed" with the reason.
- Restore (after a confirm) checks the file against its checksum, then puts back accounts, permissions, account and reset requests, announcements, notifications and saved weather days, in one transaction: if anything fails, nothing changes. It only works while maintenance mode is on. Logs and sessions are left as they are; anyone whose account the restore removes or deactivates is signed out.
- The dump also restores into an empty database by hand: `gunzip -c file.sql.gz | psql "$DATABASE_URL"` after `npm run db:migrate`.

**Logging**
- Turning maintenance mode on or off, changing the message, backups and restores are logged in System Activity under a new "System" category.

**Notes**
- The frames' Scheduled windows cards aren't on the task card, so the left column lists past backups instead.
- The daily run is a Vercel Schedule (`vercel.json`) calling `/api/backups/daily`, which only runs with the project's `CRON_SECRET`, and skips if a scheduled backup already ran in the last 20 hours.
- The Figma file has no maintenance screen frame, so it uses the layout of the 403 and 404 pages.
- Branch: `maintenance`.

## Deploying

AGAP runs on Vercel, with the database on Supabase and backups in a private Vercel Blob store.

1. Link the project: `npx vercel link`.
2. Create the backup store and connect it: `npx vercel blob create-store agap-backups --access private`, then connect it to the project in the Vercel dashboard (Storage). This sets `BLOB_STORE_ID`.
3. Set the environment variables for Production:
   - `DATABASE_URL`: Supabase's **Transaction pooler** connection string, port 6543 (Vercel can't reach the direct `db.*.supabase.co` host, which is IPv6 only).
   - `SESSION_SECRET`: a random string of at least 32 characters.
   - `CRON_SECRET`: a random string of at least 16 characters, for the daily backup and the weather refresh.
4. Apply migrations to the database: `npm run db:migrate` (and `npm run db:seed` once, for a new database).
5. Deploy: `npx vercel deploy --prod`. Both schedules (daily backup, weather every 15 minutes) turn on with the production deployment.

On Vercel, a backup with no Blob store connected fails with "Backup storage isn't set up" rather than writing to the server's temporary disk, and System Monitoring shows Backups as down.

## Automated pubmats

Every class suspension notice gets a ready-to-post image (pubmat), made from the notice itself, on its page at `/dashboard/announcements/[id]`.

**What's on it**
- Laid out like the city's own suspension posts: the City of Dasmariñas seal, "Face-to-face classes in PRESCHOOL TO ELEMENTARY citywide are", a large **SUSPENDED**, the date in a white pill ("10 SEPTEMBER 2026, THURSDAY"), the notice's message, and "CDRRMO · City of Dasmariñas" with when it was issued.
- The date is the day the notice goes out (its scheduled or published date), since notices don't have a separate effective date yet.
- Long messages are cut at a word with "…" so they always fit. Notices updated after publishing say so in the footer.

**Sizes**
- Post: 1080 × 1080 (Facebook and Instagram feed).
- Story: 1080 × 1920.

**When**
- Published notices: "Ready to post", with a note that it's reviewed and approved through AGAP.
- Drafts and scheduled notices: a preview with a "Draft · not for posting" band, so an unapproved image can't pass for a real one.
- Cancelled and archived notices: no pubmat, so an outdated image can't be downloaded and reposted.
- It's made fresh from the notice each time, so it always matches the latest version.

**How**
- Rendered to PNG on the server with `next/og` (`app/dashboard/announcements/[id]/pubmat/route.tsx`, `?size=post|story`, `&download=1` to save). It needs the "Draft announcements" permission, like the announcement pages.
- Downloads are logged in System Activity under Records ("Pubmat for … downloaded").
- Nothing is posted automatically. CDRRMO staff download the image and post it themselves.

**Notes**
- There is no Figma frame for pubmats; the layout follows a reference post from the team, with the City of Dasmariñas seal (`public/pubmat/dasmarinas_seal.png`).
- It uses the Geist font bundled with `next/og`, made heavier with a text stroke. A bold display font (`.ttf`) would make SUSPENDED closer to the reference.
- The announcement list moved onto `globalThis`, like the other shared stores. Route handlers load their own copy of the module, so the pubmat route (and the CSV exports) couldn't see announcements created in the app.
- Branch: `pubmat`.
