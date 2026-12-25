# Security review (step 7.1, self-review by Claude; not an independent audit)

## In place
BCrypt (12), HttpOnly/Secure/SameSite cookies, CSRF tokens, rotating hashed refresh tokens with reuse detection,
single-use expiring email links kept in the URL fragment, owner checks returning 404, ADMIN-only admin API,
no web route to become admin, rate limits, input validation, answers withheld until submitted,
AI input redaction and reply validation, security headers and body limit in Caddy, npm audit clean on 2026-12-25.

## Accepted or open
| Finding | Effect | Next |
|---|---|---|
| Rate limits are in memory | Reset on restart; wrong with two servers | Move to the database if scaling |
| Login limit is per email too | Someone can block a victim's login for 15 minutes | Add CAPTCHA or per IP+email if abused |
| Access token lives up to 15 minutes after logout or reset | Short window if stolen | Accept |
| Someone can register another person's email first | If the owner clicks the link, the other knows the password | Mail says to ignore; consider setting the password after verification |
| A child can give their own second address as the parent | Consent is not verified | Open decision; minors are off by default |
| Database error logs can include an email address | Personal data in logs | Filter before launch |
| No dependency or secret scanning in CI for Java | Missed advisories | Enable GitHub Dependabot and secret scanning |
| No load test, no outside security test | Unknown | Before public launch |
