package app.grindly.shared;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("app")
public record AppProperties(
        String baseUrl,
        String jwtSecret,
        boolean dev,
        boolean cookieSecure,
        boolean minorsEnabled,
        Content content,
        Mail mail,
        Ai ai,
        Retention retention) {

    public record Content(String dir, boolean importOnStart, boolean showDrafts) {}

    public record Mail(String from) {}

    public record Ai(String provider, String apiKey, String model, String baseUrl, int dailyLimit, Duration timeout,
            String cloudflareBaseUrl, String cloudflareAccountId, String cloudflareToken, String cloudflareModel,
            String voiceUrl, String voiceVersion, String voiceModel, String voiceSpeaker, String openrouterKey, String openrouterModel) {}

    public record Retention(int unverifiedDays, int consentDays, int inactiveMonths) {}
}
