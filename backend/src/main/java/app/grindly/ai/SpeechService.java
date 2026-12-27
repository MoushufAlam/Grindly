package app.grindly.ai;

import app.grindly.auth.CurrentUser;
import app.grindly.auth.UserRepository;
import app.grindly.shared.ApiException;
import app.grindly.shared.AppProperties;
import java.net.http.HttpClient;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;

/** Turns a short recording into text for browsers that cannot. The audio is never stored or logged. */
@Service
public class SpeechService {
    private static final Logger log = LoggerFactory.getLogger(SpeechService.class);

    /** Helps it hear technical words. They are only hints: nothing here is about the student. */
    private static final String TERMS = "A student answers a database viva: DBMS, SQL, DENSE_RANK, GROUP BY, HAVING, foreign key, "
            + "candidate key, super key, tuple, 3NF, BCNF, functional dependency, lossless join, ACID, serializability, "
            + "two-phase locking, deadlock, MVCC, WAL, B+ tree, clustered index, DDL, DML, TRUNCATE.";

    private final UserRepository users;
    private final List<Function<byte[], String>> providers = new ArrayList<>();

    SpeechService(UserRepository users, AppProperties props, RestClient.Builder builder) {
        this.users = users;
        var ai = props.ai();
        boolean auto = ai.provider().equals("auto");
        if ((auto || ai.provider().equals("groq")) && !ai.apiKey().isBlank()) {
            String base = ai.baseUrl() == null || ai.baseUrl().isBlank() ? "https://api.groq.com/openai/v1" : ai.baseUrl();
            RestClient client = client(builder, ai, base, ai.apiKey());
            providers.add(audio -> groq(client, audio));
        }
        if (auto && !ai.cloudflareToken().isBlank() && !ai.cloudflareAccountId().isBlank()) {
            RestClient client = client(builder, ai,
                    ai.cloudflareBaseUrl() + "/accounts/" + ai.cloudflareAccountId() + "/ai/run",
                    ai.cloudflareToken());
            providers.add(audio -> cloudflare(client, audio));
        }
    }

    public String transcribe(CurrentUser user, byte[] audio) {
        if (!user.emailVerified() || user.consentPending()) {
            throw ApiException.forbidden("Confirm your account first");
        }
        // Sending a child's voice to another company needs a decision first (docs/DECISIONS.md).
        if (users.findById(user.id()).orElseThrow(ApiException::notFound).getAdultOn() != null) {
            throw ApiException.forbidden("Voice is not available for under-18s yet. Please type.");
        }
        for (var provider : providers) {
            try {
                return provider.apply(audio).strip();
            } catch (RuntimeException e) {
                log.warn("Speech provider failed: {}", e.getClass().getSimpleName());
            }
        }
        throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Voice is not available right now. Please type.");
    }

    private static RestClient client(RestClient.Builder shared, AppProperties.Ai ai, String base, String key) {
        var factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder().connectTimeout(ai.timeout()).build());
        factory.setReadTimeout(ai.timeout().multipliedBy(2));
        return shared.clone().requestFactory(factory).baseUrl(base)
                .defaultHeader("Authorization", "Bearer " + key).build();
    }

    private static String groq(RestClient client, byte[] audio) {
        var body = new LinkedMultiValueMap<String, Object>();
        body.add("model", "whisper-large-v3-turbo");
        body.add("language", "en");
        body.add("prompt", TERMS);
        body.add("file", new ByteArrayResource(audio) {
            @Override
            public String getFilename() {
                // Groq picks the decoder from the name; browsers record WebM, or MP4 on Safari.
                return audio.length > 8 && audio[4] == 'f' && audio[5] == 't' ? "answer.mp4" : "answer.webm";
            }
        });
        return text(client.post().uri("/audio/transcriptions").contentType(MediaType.MULTIPART_FORM_DATA)
                .body(body).retrieve().body(JsonNode.class), "text");
    }

    private static String cloudflare(RestClient client, byte[] audio) {
        JsonNode reply = client.post().uri("/@cf/openai/whisper-large-v3-turbo")
                .body(Map.of("audio", Base64.getEncoder().encodeToString(audio), "language", "en", "initial_prompt", TERMS))
                .retrieve().body(JsonNode.class);
        return text(reply.path("result"), "text");
    }

    private static String text(JsonNode node, String field) {
        if (node == null || !node.path(field).isString()) {
            throw new IllegalStateException("No transcript in reply");
        }
        String text = node.path(field).asString("");
        return text.length() > 2000 ? text.substring(0, 2000) : text;
    }
}
