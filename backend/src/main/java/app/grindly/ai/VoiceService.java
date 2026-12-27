package app.grindly.ai;

import app.grindly.shared.ApiException;
import app.grindly.shared.AppProperties;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.json.JsonMapper;

/**
 * The examiner's voices, listed in voices.json. Most come from our own voice service (the voice/ folder), a few
 * from Cloudflare. When the chosen one fails another takes over. Without any, the browser falls back to the voice on the device.
 */
@Service
public class VoiceService {
    private static final Logger log = LoggerFactory.getLogger(VoiceService.class);

    private static final String CLOUDFLARE_VOICES = "@cf/deepgram/aura-2-en";

    private interface Voice {
        byte[] say(String text);
    }

    private final VoiceStore store;
    private final Clock clock;
    private final AppProperties.Ai ai;
    private final List<VoiceOption> options;
    /** Null when not set up. */
    private final RestClient own;
    private final RestClient cloudflare;

    VoiceService(VoiceStore store, Clock clock, AppProperties props, RestClient.Builder builder) {
        this.store = store;
        this.clock = clock;
        this.ai = props.ai();
        try (var file = new ClassPathResource("voices.json").getInputStream()) {
            options = List.of(JsonMapper.shared().readValue(file, VoiceOption[].class));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        own = ai.voiceUrl().isBlank() ? null : client(builder, ai.voiceUrl(), null);
        boolean account = !ai.cloudflareToken().isBlank() && !ai.cloudflareAccountId().isBlank();
        cloudflare = !ai.provider().equals("auto") || !account ? null : client(builder,
                ai.cloudflareBaseUrl() + "/accounts/" + ai.cloudflareAccountId() + "/ai/run/", ai.cloudflareToken());
    }

    public List<VoiceOption> options() {
        return options;
    }

    /** For questions, which many students hear: generated once for each voice, then kept. */
    public byte[] sayAndKeep(String text, String voiceId) {
        VoiceOption option = option(voiceId);
        String key = key(text, option);
        var kept = store.find(key);
        if (kept.isPresent()) {
            return kept.get();
        }
        byte[] audio = attempt(chosen(option), text);
        if (audio != null) {
            store.save(key, audio, clock.instant());
            return audio;
        }
        // A stand-in voice is not kept, so the chosen one is back as soon as it works again.
        return standIn(text, option);
    }

    public byte[] say(String text, String voiceId) {
        VoiceOption option = option(voiceId);
        byte[] audio = attempt(chosen(option), text);
        return audio != null ? audio : standIn(text, option);
    }

    private byte[] standIn(String text, VoiceOption option) {
        byte[] audio = null;
        if (option.limited()) {
            // The first free voice of the same gender, so the examiner stays believable.
            audio = attempt(ours(options.stream().filter(o -> !o.limited() && o.gender().equals(option.gender()))
                    .findFirst().orElseThrow()), text);
        }
        if (audio == null) {
            audio = attempt(cloudflare(ai.voiceModel(), ai.voiceSpeaker()), text);
        }
        if (audio == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "The natural voice is not available right now.");
        }
        return audio;
    }

    /** An unknown voice, perhaps one we have removed since, becomes the first in the list. */
    private VoiceOption option(String id) {
        return options.stream().filter(o -> o.id().equals(id)).findFirst().orElse(options.getFirst());
    }

    private Voice chosen(VoiceOption option) {
        return option.limited() ? cloudflare(CLOUDFLARE_VOICES, option.speaker()) : ours(option);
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

    private Voice ours(VoiceOption option) {
        return own == null ? null : text -> own.post().uri("/speech")
                .body(Map.of("text", text, "voice", option.id())).retrieve().body(byte[].class);
    }

    private Voice cloudflare(String model, String speaker) {
        return cloudflare == null ? null : text -> cloudflare.post().uri(model)
                .body(Map.of("text", text, "speaker", speaker)).retrieve().body(byte[].class);
    }

    private RestClient client(RestClient.Builder shared, String base, String token) {
        // The voice service is a plain HTTP/1.1 server.
        var factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(ai.timeout()).build());
        factory.setReadTimeout(ai.timeout());
        var builder = shared.clone().requestFactory(factory).baseUrl(base);
        return token == null ? builder.build() : builder.defaultHeader("Authorization", "Bearer " + token).build();
    }

    private String key(String text, VoiceOption option) {
        try {
            String all = option.id() + '\n' + ai.voiceVersion() + '\n' + text;
            return HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(all.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
