#!/bin/sh
# Run every few minutes from a DIFFERENT machine. Sends one request to ALERT_URL when the site is down.
# Usage: healthcheck.sh https://your.site   (ALERT_URL: any webhook that emails or messages you)
set -u
if ! curl -fsS --max-time 10 "$1/actuator/health" | grep -q '"status":"UP"'; then
    echo "DOWN: $1" >&2
    [ -n "${ALERT_URL:-}" ] && curl -fsS --max-time 10 --data-urlencode "text=Grindly is DOWN: $1" "$ALERT_URL" >/dev/null
    exit 1
fi
