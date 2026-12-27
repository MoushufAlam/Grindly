package app.grindly.ai;

import app.grindly.shared.ApiException;
import app.grindly.shared.AppProperties;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.util.HexFormat;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

/** The examiner's natural voice. Without it the browser falls back to the voice on the device. */
@Service
public class VoiceService {
    private static final Logger log = LoggerFactory.getLogger(VoiceService.class);

    private final VoiceStore store;
    private final Clock clock;
    private final AppProperties.Ai ai;
    /** Null when no voice provider is set up. */
    private final RestClient client;

    VoiceService(VoiceStore store, Clock clock, AppProperties props, RestClient.Builder builder) {
        this.store = store;
        this.clock = clock;
        this.ai = props.ai();
        if (ai.provider().equals("auto") && !ai.cloudflareToken().isBlank() && !ai.cloudflareAccountId().isBlank()) {
            var factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder().connectTimeout(ai.timeout()).build());
            factory.setReadTimeout(ai.timeout());
            client = builder.clone().requestFactory(factory)
                    .baseUrl(ai.cloudflareBaseUrl() + "/accounts/" + ai.cloudflareAccountId() + "/ai/run/")
                    .defaultHeader("Authorization", "Bearer " + ai.cloudflareToken()).build();
        } else {
            client = null;
        }
    }

    /** For questions, which many students hear: generated once, then kept. */
    public byte[] sayAndKeep(String text) {
        String key = key(text);
        return store.find(key).orElseGet(() -> {
            byte[] audio = say(text);
            store.save(key, audio, clock.instant());
            return audio;
        });
    }

    public byte[] say(String text) {
        if (client != null) {
            try {
                byte[] audio = client.post().uri(ai.voiceModel())
                        .body(Map.of("text", text, "speaker", ai.voiceSpeaker()))
                        .retrieve().body(byte[].class);
                if (audio != null && audio.length > 0) {
                    return audio;
                }
            } catch (RuntimeException e) {
                log.warn("Voice provider failed: {}", e.getClass().getSimpleName());
            }
        }
        throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "The natural voice is not available right now.");
    }

    private String key(String text) {
        try {
            String all = ai.voiceModel() + '\n' + ai.voiceSpeaker() + '\n' + text;
            return HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(all.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
