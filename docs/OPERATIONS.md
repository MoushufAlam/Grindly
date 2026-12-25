# Operations and launch

## First admin
No public way to become admin. A one-time command reads ADMIN_EMAIL from the environment and promotes that verified account. Log it.

## Monitoring
- Health endpoint, checked from outside every few minutes, with an email alert.
- Error tracking for backend and frontend, with personal data removed.
- Watch: error rate, response time, disk, AI failures and daily limit, failed logins.
- Logs rotate and have a fixed retention period.

## Data care
Daily backups, a restore test each month, data export and account deletion for users, and a written period after which unused data is deleted.

## When something breaks
Keep a runbook: roll back a release, restore a backup, switch AI off, rotate a leaked key, tell affected users and check legal reporting duties.

## Launch checklist
- [ ] Legal advice on children's data, privacy notice and terms
- [ ] Parent consent tested end to end
- [ ] Contact address for complaints and reports
- [ ] HTTPS, security headers, dependency and secret scanning
- [ ] Backup restored successfully
- [ ] Alerts received in a test
- [ ] Load test at the expected number of users
- [ ] All visible questions approved
- [ ] Licences in SOURCES.md complete, attributions shown in the app
- [ ] Accessibility and real-phone check
- [ ] Page titles and descriptions for public pages

## Commands (run from the repository root on the server)
`C="docker compose --env-file .env -f deploy/compose.yaml"`

- Deploy: set .env (POSTGRES_PASSWORD, JWT_SECRET, SITE_ADDRESS=your.domain, APP_BASE_URL=https://your.domain, MAIL_*), then `$C up -d --build`
- First admin (account must be verified):
  `$C run --rm -e ADMIN_EMAIL=you@example.com backend --app.command=promote-admin --spring.main.web-application-type=none`
- Backup: `sh deploy/backup.sh` (cron daily). Copy backups off the server, encrypted.
- Restore test (monthly): `sh deploy/restore.sh backups/<file>.dump`
- Monitoring: from another machine, cron `ALERT_URL=... sh deploy/healthcheck.sh https://your.domain` every 5 minutes.

## Runbook
- Roll back: check out the last good commit, `$C up -d --build`. Migrations are not undone; restore a backup if the schema must go back.
- Restore live data: `$C stop backend`, `sh deploy/restore.sh <file> grindly`, `$C start backend`.
- Switch AI off: set AI_PROVIDER=self in .env, `$C up -d backend`.
- Leaked key: replace it in .env and `$C up -d backend`. A new JWT_SECRET ends all access tokens; also `delete from refresh_token` to sign everyone out.
- Data incident: preserve logs, tell affected users, check reporting duties (CERT-In, DPDP) with a lawyer.

## Retention
Unconfirmed accounts 7 days, awaiting parent 14 days, unused 24 months (nightly job). Logs: 5 files of 10 MB per service. Backups 30 days.
