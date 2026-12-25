package app.grindly.ai;

import app.grindly.shared.AppProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestClient;

@Configuration
public class AiConfig {
    /** Null evaluator means "self": the student rates their own answer. */
    public record Provider(AnswerEvaluator evaluator) {}

    @Bean
    Provider aiProvider(AppProperties props, RestClient.Builder builder) {
        var ai = props.ai();
        String custom = ai.baseUrl() == null ? "" : ai.baseUrl();
        return switch (ai.provider()) {
            case "mock" -> new Provider(new MockEvaluator());
            case "groq" -> new Provider(ai.apiKey().isBlank() || ai.model().isBlank()
                    ? null // no key or model: run without AI
                    : new ChatEvaluator(builder, ai, custom.isBlank() ? "https://api.groq.com/openai/v1" : custom));
            case "ollama" -> new Provider(ai.model().isBlank()
                    ? null
                    : new ChatEvaluator(builder, ai, custom.isBlank() ? "http://localhost:11434/v1" : custom));
            case "self" -> new Provider(null);
            default -> throw new IllegalStateException("Unknown AI_PROVIDER: " + ai.provider());
        };
    }
}
