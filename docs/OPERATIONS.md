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
