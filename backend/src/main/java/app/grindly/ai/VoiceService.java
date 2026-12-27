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

/**
 * The examiner's voice. Our own voice service (the voice/ folder) comes first, then Cloudflare.
 * Without either, the browser falls back to the voice on the device.
 */
@Service
public class VoiceService {
    private static final Logger log = LoggerFactory.getLogger(VoiceService.class);

    private interface Voice {
        byte[] say(String text);
    }

    private final VoiceStore store;
    private final Clock clock;
    private final AppProperties.Ai ai;
    /** Null when not set up. */
    private final Voice own;
    private final Voice cloudflare;

    VoiceService(VoiceStore store, Clock clock, AppProperties props, RestClient.Builder builder) {
        this.store = store;
        this.clock = clock;
        this.ai = props.ai();
        own = ai.voiceUrl().isBlank() ? null : own(client(builder, ai.voiceUrl(), null));
        boolean account = !ai.cloudflareToken().isBlank() && !ai.cloudflareAccountId().isBlank();
        cloudflare = !ai.provider().equals("auto") || !account ? null : cloudflare(client(builder,
                ai.cloudflareBaseUrl() + "/accounts/" + ai.cloudflareAccountId() + "/ai/run/", ai.cloudflareToken()));
    }

    /** For questions, which many students hear: generated once, then kept. */
    public byte[] sayAndKeep(String text) {
        String key = key(text);
        var kept = store.find(key);
        if (kept.isPresent()) {
            return kept.get();
        }
        byte[] audio = attempt(own != null ? own : cloudflare, text);
        if (audio != null) {
            store.save(key, audio, clock.instant());
            return audio;
        }
        // The stand-in voice is not kept, so the usual one is back as soon as it works again.
        return say(text);
    }

    public byte[] say(String text) {
        byte[] audio = attempt(own, text);
        if (audio == null) {
            audio = attempt(cloudflare, text);
        }
        if (audio == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "The natural voice is not available right now.");
        }
        return audio;
    }

    private static byte[] attempt(Voice voice, String text) {
        if (voice == null) {
            return null;
        }
        try {
            byte[] audio = voice.say(text);
            return audio == null || audio.length == 0 ? null : audio;
        } catch (RuntimeException e) {
            log.warn("Voice failed: {}", e.getClass().getSimpleName());
            return null;
        }
    }

    private Voice own(RestClient client) {
        return text -> client.post().uri("/speech").body(Map.of("text", text)).retrieve().body(byte[].class);
    }

    private Voice cloudflare(RestClient client) {
        return text -> client.post().uri(ai.voiceModel()).body(Map.of("text", text, "speaker", ai.voiceSpeaker()))
                .retrieve().body(byte[].class);
    }

    private RestClient client(RestClient.Builder shared, String base, String token) {
        // The voice service is a plain HTTP/1.1 server.
        var factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(ai.timeout()).build());
        factory.setReadTimeout(ai.timeout());
        var builder = shared.clone().requestFactory(factory).baseUrl(base);
        return token == null ? builder.build() : builder.defaultHeader("Authorization", "Bearer " + token).build();
    }

    private String key(String text) {
        try {
            String voice = own != null ? "own\n" + ai.voiceName() : ai.voiceModel() + '\n' + ai.voiceSpeaker();
            String all = voice + '\n' + text;
            return HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(all.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
