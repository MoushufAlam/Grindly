package app.grindly.ai;

import app.grindly.shared.AppProperties;
import app.grindly.shared.Tokens;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/** Limits, caching and fallback around the evaluator. Empty means "let the student self-rate". */
@Service
@RequiredArgsConstructor
public class EvaluationService {
    private static final Logger log = LoggerFactory.getLogger(EvaluationService.class);

    private final AiConfig.Provider provider;
    private final AiStore store;
    private final AppProperties props;
    private final Clock clock;

    public Optional<AnswerEvaluator.Result> evaluate(long userId, AnswerEvaluator.Request request) {
        if (provider.evaluator() == null || request.keyPoints().isEmpty()) {
            return Optional.empty();
        }
        // "I don't know" needs no AI call.
        if (request.answer().isBlank()) {
            return Optional.of(new AnswerEvaluator.Result(Set.of(), "No problem, let's move on.", null, null));
        }
        String key = Tokens.sha256(props.ai().model() + "\n" + request.question() + "\n" + request.keyPoints() + "\n" + request.ask() + "\n"
                + request.answer().strip().toLowerCase(Locale.ROOT).replaceAll("\\s+", " "));
        var cached = store.cached(key);
        if (cached.isPresent()) {
            return cached;
        }
        if (!store.takeQuota(userId, LocalDate.now(clock), props.ai().dailyLimit())) {
            return Optional.empty();
        }
        try {
            var result = provider.evaluator().evaluate(request);
            store.cache(key, result, clock.instant());
            return Optional.of(result);
        } catch (RuntimeException e) {
            log.warn("AI evaluation failed, falling back to self-rating: {}", e.getClass().getSimpleName());
            return Optional.empty();
        }
    }
}
