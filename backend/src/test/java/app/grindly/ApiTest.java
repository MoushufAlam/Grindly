package app.grindly;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

import app.grindly.auth.Mailer;
import app.grindly.shared.RateLimiter;
import jakarta.servlet.http.Cookie;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;
import org.junit.jupiter.api.BeforeEach;
import org.mockito.Mockito;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.postgresql.PostgreSQLContainer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Full application against a real PostgreSQL. One container is shared by all test classes. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(ApiTest.Config.class)
public abstract class ApiTest {
    @TestConfiguration
    static class Config {
        @Bean
        @ServiceConnection
        PostgreSQLContainer postgres() {
            return new PostgreSQLContainer("postgres:18-alpine");
        }

        @Bean
        @Primary
        TestClock testClock() {
            return new TestClock();
        }
    }

    protected static final String PASSWORD = "correct horse battery";

    @Autowired protected MockMvc mvc;
    @Autowired protected TestClock clock;
    @Autowired protected RateLimiter limiter;
    @MockitoBean protected Mailer mailer;

    protected final JsonMapper json = JsonMapper.shared();

    @BeforeEach
    void resetLimits() {
        limiter.reset();
    }

    protected record Client(String email, Cookie access, Cookie refresh) {}

    protected MockHttpServletRequestBuilder send(MockHttpServletRequestBuilder request, Client client, Object body) {
        if (client != null) {
            request.cookie(client.access(), client.refresh());
        }
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        }
        return request.with(csrf());
    }

    protected ResultActions doPost(String url, Client client, Object body) throws Exception {
        return mvc.perform(send(post(url), client, body));
    }

    protected ResultActions doGet(String url, Client client) throws Exception {
        return mvc.perform(send(get(url), client, null));
    }

    protected ResultActions doPatch(String url, Client client, Object body) throws Exception {
        return mvc.perform(send(patch(url), client, body));
    }

    protected ResultActions doDelete(String url, Client client, Object body) throws Exception {
        return mvc.perform(send(delete(url), client, body));
    }

    protected JsonNode body(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString());
    }

    protected static String newEmail() {
        return UUID.randomUUID() + "@example.com";
    }

    /** The token from the newest link mailed to this address. */
    protected String mailedToken(String email) {
        ArgumentCaptor<String> text = ArgumentCaptor.forClass(String.class);
        Mockito.verify(mailer, Mockito.atLeastOnce()).send(Mockito.eq(email), Mockito.anyString(), text.capture());
        List<String> all = new ArrayList<>(text.getAllValues());
        var matcher = Pattern.compile("#token=(\\S+)").matcher(all.get(all.size() - 1));
        if (!matcher.find()) {
            throw new AssertionError("No link in mail");
        }
        return matcher.group(1);
    }

    protected Client login(String email, String password) throws Exception {
        var response = doPost("/api/v1/auth/login", null, java.util.Map.of("email", email, "password", password))
                .andReturn().getResponse();
        return new Client(email, response.getCookie("access"), response.getCookie("refresh"));
    }

    /** A verified adult, logged in. */
    protected Client newUser() throws Exception {
        String email = newEmail();
        doPost("/api/v1/auth/register", null,
                java.util.Map.of("email", email, "password", PASSWORD, "birthDate", "1995-05-05"));
        doPost("/api/v1/auth/verify-email", null, java.util.Map.of("token", mailedToken(email)));
        return login(email, PASSWORD);
    }
}
