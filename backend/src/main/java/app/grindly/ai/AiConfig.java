package app.grindly.ai;

import app.grindly.shared.AppProperties;
import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestClient;

/**
 * AI_PROVIDER: self (off), auto (every provider that has a key, in order), groq, ollama or mock.
 */
@Configuration
public class AiConfig {
    private static final Logger log = LoggerFactory.getLogger(AiConfig.class);

    /** Null evaluator means "self": the student rates their own answer. */
    public record Provider(AnswerEvaluator evaluator) {}

    @Bean
    Provider aiProvider(AppProperties props, RestClient.Builder builder, Clock clock) {
        var ai = props.ai();
        return switch (ai.provider()) {
            case "mock" -> new Provider(new MockEvaluator());
            case "self" -> new Provider(null);
            case "groq" -> new Provider(ai.apiKey().isBlank() ? null : groq(ai, builder));
            case "ollama" -> new Provider(ai.model().isBlank()
                    ? null
                    : new ChatEvaluator(builder, ai.timeout(), or(ai.baseUrl(), "http://localhost:11434/v1"), "",
                            ai.model(), Map.of()));
            case "auto" -> new Provider(chain(ai, builder, clock));
            default -> throw new IllegalStateException("Unknown AI_PROVIDER: " + ai.provider());
        };
    }

    private AnswerEvaluator chain(AppProperties.Ai ai, RestClient.Builder builder, Clock clock) {
        List<FallbackEvaluator.Named> providers = new ArrayList<>();
        if (!ai.apiKey().isBlank()) {
            providers.add(new FallbackEvaluator.Named("groq", groq(ai, builder)));
        }
        if (!ai.cloudflareToken().isBlank() && !ai.cloudflareAccountId().isBlank()) {
            providers.add(new FallbackEvaluator.Named("cloudflare", new ChatEvaluator(builder, ai.timeout(),
                    "https://api.cloudflare.com/client/v4/accounts/" + ai.cloudflareAccountId() + "/ai/v1",
                    ai.cloudflareToken(), ai.cloudflareModel(), Map.of())));
        }
        if (!ai.openrouterKey().isBlank() && !ai.openrouterModel().isBlank()) {
            providers.add(new FallbackEvaluator.Named("openrouter", new ChatEvaluator(builder, ai.timeout(),
                    "https://openrouter.ai/api/v1", ai.openrouterKey(), ai.openrouterModel(), Map.of())));
        }
        log.info("AI providers: {}", providers.stream().map(FallbackEvaluator.Named::name).toList());
        return providers.isEmpty() ? null : new FallbackEvaluator(providers, clock);
    }

    private static AnswerEvaluator groq(AppProperties.Ai ai, RestClient.Builder builder) {
        String model = or(ai.model(), "openai/gpt-oss-120b");
        // Less "thinking" means faster replies and fewer tokens against the limit.
        Map<String, Object> extra = model.startsWith("openai/gpt-oss") ? Map.of("reasoning_effort", "low") : Map.of();
        return new ChatEvaluator(builder, ai.timeout(), or(ai.baseUrl(), "https://api.groq.com/openai/v1"),
                ai.apiKey(), model, extra);
    }

    private static String or(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }
}
