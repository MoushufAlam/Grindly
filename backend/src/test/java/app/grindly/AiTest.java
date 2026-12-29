package app.grindly;

import static org.assertj.core.api.Assertions.assertThat;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.JsonNode;

/** The real HTTP client against a fake provider, so no key is needed. */
@TestPropertySource(properties = {"app.ai.provider=groq", "app.ai.api-key=test-key", "app.ai.model=test-model",
        "app.ai.daily-limit=3"})
class AiTest extends ApiTest {
    static final HttpServer SERVER;
    static final AtomicInteger CALLS = new AtomicInteger();
    static final AtomicInteger STATUS = new AtomicInteger(200);
    static final AtomicReference<String> REPLY = new AtomicReference<>();
    static final AtomicReference<String> RECEIVED = new AtomicReference<>();

    static {
        try {
            SERVER = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        SERVER.createContext("/chat/completions", exchange -> {
            CALLS.incrementAndGet();
            RECEIVED.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] out = REPLY.get().getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(STATUS.get(), out.length);
            exchange.getResponseBody().write(out);
            exchange.close();
        });
        SERVER.createContext("/audio/transcriptions", exchange -> {
            exchange.getRequestBody().readAllBytes();
            byte[] out = "{\"text\":\" it is unique \"}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, out.length);
            exchange.getResponseBody().write(out);
            exchange.close();
        });
        SERVER.start();
    }

    @DynamicPropertySource
    static void url(DynamicPropertyRegistry registry) {
        registry.add("app.ai.base-url", () -> "http://127.0.0.1:" + SERVER.getAddress().getPort());
    }

    @AfterAll
    static void stop() {
        SERVER.stop(0);
    }

    @BeforeEach
    void reset() {
        CALLS.set(0);
        STATUS.set(200);
    }

    private void reply(String content) {
        REPLY.set(json.writeValueAsString(Map.of(
                "choices", java.util.List.of(Map.of("message", Map.of("content", content))),
                "usage", Map.of("total_tokens", 10))));
    }

    /** Starts a one-question session and returns the current item. */
    private long[] startHard(Client user) throws Exception {
        long subject = body(doGet("/api/v1/subjects", user)).get(0).path("id").asLong();
        long session = body(doPost("/api/v1/sessions", user,
                Map.of("mode", "PRACTICE", "subjectId", subject, "difficulty", "EASY"))).path("id").asLong();
        long item = body(doGet("/api/v1/sessions/" + session + "/next", user)).path("item").path("itemId").asLong();
        return new long[] {session, item};
    }

    private JsonNode answer(Client user, String text) throws Exception {
        long[] s = startHard(user);
        return body(doPost("/api/v1/sessions/" + s[0] + "/attempts", user, Map.of("itemId", s[1], "answer", text)));
    }

    private long firstPointId(Client user) throws Exception {
        STATUS.set(429);
        reply("{}");
        long id = answer(user, "probe " + System.nanoTime()).path("keyPoints").get(0).path("id").asLong();
        STATUS.set(200);
        CALLS.set(0);
        return id;
    }

    @Test
    void marksCoveredPointsComputesTheScoreAndSendsNoContactDetails() throws Exception {
        Client user = newUser();
        long point = firstPointId(user);
        reply("{\"covered\":[" + point + "],\"tip\":\"Also think about nulls.\"}");
        JsonNode feedback = answer(user, "It is unique. Mail me at kid@example.com or +91 98765 43210");
        assertThat(feedback.path("aiMarked").asBoolean()).isTrue();
        assertThat(feedback.path("score").asInt()).isEqualTo(50);
        assertThat(feedback.path("tip").asString("")).isEqualTo("Also think about nulls.");
        assertThat(RECEIVED.get()).doesNotContain("kid@example.com").doesNotContain("98765")
                .doesNotContain(user.email());
    }

    @Test
    void vivaMarksFlowsOnAndAsksAboutTheMissedPointWithoutSelfRating() throws Exception {
        Client user = newUser();
        long subject = body(doGet("/api/v1/subjects", user)).get(0).path("id").asLong();
        long session = body(doPost("/api/v1/sessions", user,
                Map.of("mode", "VIVA", "subjectId", subject, "difficulty", "EASY"))).path("id").asLong();
        String next = "/api/v1/sessions/" + session + "/next";
        long item = body(doGet(next, user)).path("item").path("itemId").asLong();
        reply("{\"covered\":[],\"reply\":\"Let us look closer.\"}");
        var answer = Map.of("itemId", item, "answer", "no idea really " + System.nanoTime());
        String attempts = "/api/v1/sessions/" + session + "/attempts";
        JsonNode feedback = body(doPost(attempts, user, answer));
        assertThat(feedback.path("rating").asString("")).isEqualTo("DIDNT");
        assertThat(feedback.path("reply").asString("")).isEqualTo("Let us look closer.");
        assertThat(body(doGet(next, user)).path("item").path("followUp").asBoolean()).isTrue();
        // A retry of the same answer returns what was saved and calls nothing new.
        assertThat(body(doPost(attempts, user, answer)).path("attemptId")).isEqualTo(feedback.path("attemptId"));
        assertThat(CALLS.get()).isEqualTo(1);
    }

    @Test
    void asksAFollowUpAboutWhatTheStudentSaid() throws Exception {
        Client user = newUser();
        long subject = body(doGet("/api/v1/subjects", user)).get(0).path("id").asLong();
        long session = body(doPost("/api/v1/sessions", user,
                Map.of("mode", "CRAM", "subjectId", subject, "size", 1))).path("id").asLong();
        String next = "/api/v1/sessions/" + session + "/next";
        String attempts = "/api/v1/sessions/" + session + "/attempts";
        long item = body(doGet(next, user)).path("item").path("itemId").asLong();
        reply("{\"covered\":[],\"reply\":\"Hmm.\",\"ask\":{\"question\":\"You said unique. Why?\",\"correct\":\"Secret.\"}}");
        doPost(attempts, user, Map.of("itemId", item, "answer", "it is unique " + System.nanoTime()));

        var asked = doGet(next, user);
        assertThat(asked.andReturn().getResponse().getContentAsString()).doesNotContain("Secret.");
        assertThat(body(asked).path("item").path("question").asString("")).isEqualTo("You said unique. Why?");
        assertThat(body(asked).path("item").path("followUp").asBoolean()).isTrue();

        // Its answer is marked, but it never leads to another follow-up.
        doPost(attempts, user, Map.of("itemId", body(asked).path("item").path("itemId").asLong(),
                "answer", "because " + System.nanoTime()));
        assertThat(RECEIVED.get()).contains("Secret.").doesNotContain("Also add");
        assertThat(body(doGet(next, user)).path("done").asBoolean()).isTrue();
        JsonNode rows = body(doGet("/api/v1/sessions/" + session + "/summary", user)).path("rows");
        assertThat(rows.size()).isEqualTo(2);
        assertThat(rows.get(1).path("fromAi").asBoolean()).isTrue();
        assertThat(rows.get(1).path("modelAnswer").asString("")).isEqualTo("Secret.");
    }

    @Test
    void dropsAnUnsafeFollowUpAndGoesOn() throws Exception {
        Client user = newUser();
        long subject = body(doGet("/api/v1/subjects", user)).get(0).path("id").asLong();
        long session = body(doPost("/api/v1/sessions", user,
                Map.of("mode", "CRAM", "subjectId", subject, "size", 1))).path("id").asLong();
        String next = "/api/v1/sessions/" + session + "/next";
        long item = body(doGet(next, user)).path("item").path("itemId").asLong();
        reply("{\"covered\":[],\"reply\":\"Not quite.\",\"ask\":{\"question\":\"See www.bad.example?\",\"correct\":\"x\"}}");
        doPost("/api/v1/sessions/" + session + "/attempts", user,
                Map.of("itemId", item, "answer", "no idea really " + System.nanoTime()));
        assertThat(body(doGet(next, user)).path("done").asBoolean()).isTrue();
    }

    @Test
    void transcribesARecordingForASignedInAdultOnly() throws Exception {
        Client user = newUser();
        var audio = new org.springframework.mock.web.MockMultipartFile("audio", "a.webm", "audio/webm", new byte[] {1, 2});
        var csrf = org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf();
        var request = org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart("/api/v1/speech")
                .file(audio).with(csrf);
        mvc.perform(request).andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status()
                .isUnauthorized());
        var result = mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                .multipart("/api/v1/speech").file(audio).cookie(user.access()).with(csrf));
        assertThat(body(result).path("text").asString("")).isEqualTo("it is unique");
    }

    @Test
    void rateLimitFallsBackToSelfRatingWithoutRetry() throws Exception {
        Client user = newUser();
        STATUS.set(429);
        reply("{}");
        JsonNode feedback = answer(user, "anything " + System.nanoTime());
        assertThat(feedback.path("aiMarked").asBoolean()).isFalse();
        assertThat(feedback.path("modelAnswer").asString("")).isNotBlank();
        assertThat(CALLS.get()).isEqualTo(1);
    }

    @Test
    void badReplyFallsBackAfterOneRetry() throws Exception {
        Client user = newUser();
        reply("{\"covered\":[999999],\"tip\":\"x\"}");
        assertThat(answer(user, "bad " + System.nanoTime()).path("aiMarked").asBoolean()).isFalse();
        assertThat(CALLS.get()).isEqualTo(2);
    }

    @Test
    void unsafeTipIsDroppedAndDailyLimitStopsCalls() throws Exception {
        Client user = newUser();
        reply("{\"covered\":[],\"tip\":\"Visit http://evil.example\"}");
        for (int i = 0; i < 3; i++) {
            JsonNode feedback = answer(user, "attempt " + System.nanoTime());
            assertThat(feedback.path("aiMarked").asBoolean()).isTrue();
            assertThat(feedback.path("tip").isNull()).isTrue();
        }
        assertThat(answer(user, "over " + System.nanoTime()).path("aiMarked").asBoolean()).isFalse();
        assertThat(CALLS.get()).isEqualTo(3);
    }

    private JsonNode timedAnswer(Client user, long session, String text) throws Exception {
        long item = body(doGet("/api/v1/sessions/" + session + "/next", user)).path("item").path("itemId").asLong();
        doPost("/api/v1/sessions/" + session + "/attempts", user, Map.of("itemId", item, "answer", text));
        return body(doGet("/api/v1/sessions/" + session + "/next", user));
    }

    private long timed(Client user, int level) throws Exception {
        long subject = body(doGet("/api/v1/subjects", user)).get(0).path("id").asLong();
        return body(doPost("/api/v1/sessions", user, Map.of("mode", "VIVA", "subjectId", subject, "level", level,
                "minutes", 5))).path("id").asLong();
    }

    private static final String ASKS = """
            {"covered":[],"reply":"Hmm, not quite.","tip":"Read it again.",
             "ask":{"question":"What makes one row different?","correct":"Its key."}}""";

    @Test
    void timedVivaGivesOneSteppingStoneToABeginnerThenMovesOn() throws Exception {
        Client user = newUser();
        long session = timed(user, 1);
        reply(ASKS);
        JsonNode next = timedAnswer(user, session, "something about tables");
        assertThat(RECEIVED.get()).contains("stepping-stone").doesNotContain("hard round");
        assertThat(next.path("item").path("question").asString("")).isEqualTo("What makes one row different?");
        assertThat(next.toString()).doesNotContain("Its key.");
        next = timedAnswer(user, session, "no idea really");
        assertThat(next.path("item").path("followUp").asBoolean()).isFalse();
    }

    @Test
    void timedVivaPushesAStrongStudentHarder() throws Exception {
        Client user = newUser();
        long session = timed(user, 5);
        reply(ASKS);
        timedAnswer(user, session, "a value from another table");
        assertThat(RECEIVED.get()).contains("hard round").doesNotContain("stepping-stone");
    }
}
