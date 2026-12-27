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
    static volatile int ownStatus = 500;
    static volatile String lastBody = "";
    static volatile String lastModel = "";

    static {
        try {
            SERVER = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        SERVER.createContext("/accounts/acc/ai/run/", exchange -> {
            CALLS.incrementAndGet();
            lastModel = exchange.getRequestURI().getPath();
            lastBody = new String(exchange.getRequestBody().readAllBytes());
            exchange.getResponseHeaders().add("Content-Type", "audio/mpeg");
            exchange.sendResponseHeaders(status, 3);
            exchange.getResponseBody().write(new byte[] {1, 2, 3});
            exchange.close();
        });
        SERVER.createContext("/speech", exchange -> {
            lastBody = new String(exchange.getRequestBody().readAllBytes());
            exchange.getResponseHeaders().add("Content-Type", "audio/mpeg");
            exchange.sendResponseHeaders(ownStatus, 4);
            exchange.getResponseBody().write(new byte[] {'R', 'I', 'F', 'F'});
            exchange.close();
        });
        SERVER.start();
    }

    @DynamicPropertySource
    static void url(DynamicPropertyRegistry registry) {
        registry.add("app.ai.voice-url", () -> "http://127.0.0.1:" + SERVER.getAddress().getPort());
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

        // Both voices down, then only our own down: the stand-in answers but is not kept.
        status = 500;
        doGet(url, user).andExpect(status().isServiceUnavailable());
        status = 200;
        assertThat(sound(url, user)).containsExactly(1, 2, 3);
        // Ours is back, and from now on the question is kept.
        ownStatus = 200;
        assertThat(sound(url, user)).containsExactly('R', 'I', 'F', 'F');
        ownStatus = 500;
        CALLS.set(0);
        assertThat(sound(url, user)).containsExactly('R', 'I', 'F', 'F');
        assertThat(CALLS.get()).isZero();

        // Each voice is made and kept separately. An unknown one becomes the usual voice.
        ownStatus = 200;
        sound(url + "?voice=af_heart", user);
        assertThat(lastBody).contains("af_heart");
        lastBody = "";
        sound(url + "?voice=../../etc", user);
        assertThat(lastBody).isEmpty();
        // A limited voice comes from Cloudflare; when that fails, one of ours of the same gender takes over.
        assertThat(sound(url + "?voice=xf_thalia", user)).containsExactly(1, 2, 3);
        assertThat(lastModel).endsWith("aura-2-en");
        assertThat(lastBody).contains("thalia");
        status = 429;
        assertThat(sound(url + "?voice=xm_hermes", user)).containsExactly('R', 'I', 'F', 'F');
        assertThat(lastBody).contains("bm_fable");
        status = 200;

        assertThat(body(doGet("/api/v1/voices", user)).size()).isGreaterThan(30);
        doGet("/api/v1/voices", null).andExpect(status().isUnauthorized());

        doGet(url, newUser()).andExpect(status().isNotFound());
        doGet(url, null).andExpect(status().isUnauthorized());
        // A question that has not been asked yet stays secret.
        doGet("/api/v1/sessions/" + session + "/items/" + (item.path("itemId").asLong() + 1) + "/voice", user)
                .andExpect(status().isNotFound());
        doGet("/api/v1/attempts/999999/voice", user).andExpect(status().isNotFound());
    }

    private byte[] sound(String url, Client user) throws Exception {
        return doGet(url, user).andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
    }
}
