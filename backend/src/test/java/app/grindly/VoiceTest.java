package app.grindly;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.JsonNode;

@TestPropertySource(properties = {"app.ai.provider=auto", "app.ai.api-key=", "app.ai.openrouter-key=",
        "app.ai.cloudflare-account-id=acc", "app.ai.cloudflare-token=test"})
class VoiceTest extends ApiTest {
    static final HttpServer SERVER;
    static final AtomicInteger CALLS = new AtomicInteger();
    static volatile int status = 200;

    static {
        try {
            SERVER = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        SERVER.createContext("/accounts/acc/ai/run/", exchange -> {
            CALLS.incrementAndGet();
            exchange.getRequestBody().readAllBytes();
            exchange.getResponseHeaders().add("Content-Type", "audio/mpeg");
            exchange.sendResponseHeaders(status, 3);
            exchange.getResponseBody().write(new byte[] {1, 2, 3});
            exchange.close();
        });
        SERVER.start();
    }

    @DynamicPropertySource
    static void url(DynamicPropertyRegistry registry) {
        registry.add("app.ai.cloudflare-base-url", () -> "http://127.0.0.1:" + SERVER.getAddress().getPort());
    }

    @AfterAll
    static void stop() {
        SERVER.stop(0);
    }

    @Test
    void speaksOnlyTheOwnersCurrentQuestionAndGeneratesItOnce() throws Exception {
        Client user = newUser();
        long subject = body(doGet("/api/v1/subjects", user)).get(0).path("id").asLong();
        long session = body(doPost("/api/v1/sessions", user,
                Map.of("mode", "VIVA", "subjectId", subject, "size", 2))).path("id").asLong();
        JsonNode item = body(doGet("/api/v1/sessions/" + session + "/next", user)).path("item");
        String url = "/api/v1/sessions/" + session + "/items/" + item.path("itemId").asLong() + "/voice";

        status = 500;
        doGet(url, user).andExpect(status().isServiceUnavailable());
        status = 200;
        CALLS.set(0);
        byte[] audio = doGet(url, user).andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        assertThat(audio).containsExactly(1, 2, 3);
        doGet(url, user).andExpect(status().isOk());
        assertThat(CALLS.get()).isEqualTo(1);

        doGet(url, newUser()).andExpect(status().isNotFound());
        doGet(url, null).andExpect(status().isUnauthorized());
        // A question that has not been asked yet stays secret.
        doGet("/api/v1/sessions/" + session + "/items/" + (item.path("itemId").asLong() + 1) + "/voice", user)
                .andExpect(status().isNotFound());
        doGet("/api/v1/attempts/999999/voice", user).andExpect(status().isNotFound());
    }
}
