package app.grindly.shared;

import java.time.Clock;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Fixed-window counter held in memory. Enough for one server; move to the database if there are more. */
@Component
@RequiredArgsConstructor
public class RateLimiter {
    private record Window(long endsAt, int count) {}

    private final Map<String, Window> windows = new ConcurrentHashMap<>();
    private final Clock clock;

    public void check(String key, int limit, Duration window) {
        long now = clock.millis();
        Window w = windows.compute(key, (k, old) -> old == null || old.endsAt() <= now
                ? new Window(now + window.toMillis(), 1)
                : new Window(old.endsAt(), old.count() + 1));
        if (w.count() > limit) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many tries. Please wait a while.");
        }
    }

    public void reset() {
        windows.clear();
    }

    @Scheduled(fixedDelay = 600_000)
    void evictExpired() {
        long now = clock.millis();
        windows.values().removeIf(w -> w.endsAt() <= now);
    }
}
