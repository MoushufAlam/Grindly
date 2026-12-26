package app.grindly.ai;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.client.HttpClientErrorException;

/** Tries each provider in order. One that reports its limit is skipped for a minute. */
class FallbackEvaluator implements AnswerEvaluator {
    private static final Logger log = LoggerFactory.getLogger(FallbackEvaluator.class);

    record Named(String name, AnswerEvaluator evaluator) {}

    private final List<Named> providers;
    private final Clock clock;
    private final Map<String, Instant> restingUntil = new ConcurrentHashMap<>();

    FallbackEvaluator(List<Named> providers, Clock clock) {
        this.providers = providers;
        this.clock = clock;
    }

    @Override
    public Result evaluate(Request request) {
        RuntimeException failure = new IllegalStateException("Every AI provider is resting");
        for (Named provider : providers) {
            if (clock.instant().isBefore(restingUntil.getOrDefault(provider.name(), Instant.MIN))) {
                continue;
            }
            try {
                return provider.evaluator().evaluate(request);
            } catch (RuntimeException e) {
                if (e instanceof HttpClientErrorException.TooManyRequests) {
                    restingUntil.put(provider.name(), clock.instant().plusSeconds(60));
                }
                log.warn("AI provider {} failed: {}", provider.name(), e.getClass().getSimpleName());
                failure = e;
            }
        }
        throw failure;
    }
}
