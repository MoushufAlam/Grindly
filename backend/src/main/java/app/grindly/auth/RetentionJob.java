package app.grindly.auth;

import app.grindly.shared.AppProperties;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Deletes data we no longer have a reason to keep. Periods are written in docs/OPERATIONS.md. */
@Component
@RequiredArgsConstructor
public class RetentionJob {
    private static final Logger log = LoggerFactory.getLogger(RetentionJob.class);

    private final UserRepository users;
    private final PasswordTokenRepository links;
    private final RefreshTokenRepository refreshTokens;
    private final AppProperties props;
    private final Clock clock;

    @Scheduled(cron = "0 30 3 * * *")
    @Transactional
    public void run() {
        Instant now = clock.instant();
        var r = props.retention();
        int unverified = users.deleteUnverified(now.minus(Duration.ofDays(r.unverifiedDays())));
        int noConsent = users.deleteAwaitingConsent(now.minus(Duration.ofDays(r.consentDays())));
        int inactive = users.deleteInactive(now.atZone(ZoneOffset.UTC).minusMonths(r.inactiveMonths()).toInstant());
        links.deleteExpired(now);
        refreshTokens.deleteExpired(now);
        log.info("Retention: removed {} unverified, {} without consent, {} inactive accounts",
                unverified, noConsent, inactive);
    }
}
