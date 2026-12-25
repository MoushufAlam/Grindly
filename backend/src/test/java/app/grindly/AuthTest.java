package app.grindly;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import app.grindly.admin.ReportRepository;
import app.grindly.auth.RetentionJob;
import app.grindly.auth.UserRepository;
import java.time.Duration;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class AuthTest extends ApiTest {
    @Autowired UserRepository users;
    @Autowired RetentionJob retention;
    @Autowired ReportRepository reports;

    @Test
    void wrongPasswordAndUnknownEmailLookTheSame() throws Exception {
        Client user = newUser();
        for (String email : new String[] {user.email(), newEmail()}) {
            doPost("/api/v1/auth/login", null, Map.of("email", email, "password", "not the password"))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.detail").value("Wrong email or password"));
        }
    }

    @Test
    void repeatedLoginFailuresAreLimited() throws Exception {
        var body = Map.of("email", newEmail(), "password", "not the password");
        for (int i = 0; i < 8; i++) {
            doPost("/api/v1/auth/login", null, body).andExpect(status().isUnauthorized());
        }
        doPost("/api/v1/auth/login", null, body).andExpect(status().isTooManyRequests());
    }

    @Test
    void postWithoutCsrfTokenIsRefused() throws Exception {
        mvc.perform(post("/api/v1/auth/logout")).andExpect(status().isForbidden());
    }

    @Test
    void cookiesAreLockedDown() throws Exception {
        Client user = newUser();
        assertThat(user.access().isHttpOnly()).isTrue();
        assertThat(user.access().getSecure()).isTrue();
        assertThat(user.refresh().getPath()).isEqualTo("/api/v1/auth");
    }

    @Test
    void accessTokenExpiresAndRefreshRotates() throws Exception {
        Client user = newUser();
        doGet("/api/v1/me", user).andExpect(status().isOk()).andExpect(jsonPath("$.email").value(user.email()));
        clock.advance(Duration.ofMinutes(16));
        doGet("/api/v1/me", user).andExpect(status().isUnauthorized());

        var response = doPost("/api/v1/auth/refresh", user, null)
                .andExpect(status().isNoContent()).andReturn().getResponse();
        Client renewed = new Client(user.email(), response.getCookie("access"), response.getCookie("refresh"));
        doGet("/api/v1/me", renewed).andExpect(status().isOk());

        // Using the old refresh token again signs the whole family out.
        doPost("/api/v1/auth/refresh", user, null).andExpect(status().isUnauthorized());
        doPost("/api/v1/auth/refresh", renewed, null).andExpect(status().isUnauthorized());
    }

    @Test
    void logoutEndsTheRefreshToken() throws Exception {
        Client user = newUser();
        doPost("/api/v1/auth/logout", user, null).andExpect(status().isNoContent());
        doPost("/api/v1/auth/refresh", user, null).andExpect(status().isUnauthorized());
    }

    @Test
    void verificationLinkWorksOnceAndExpires() throws Exception {
        String email = newEmail();
        var register = Map.of("email", email, "password", PASSWORD, "birthDate", "1990-01-01");
        doPost("/api/v1/auth/register", null, register).andExpect(status().isAccepted());
        String token = mailedToken(email);
        clock.advance(Duration.ofHours(25));
        doPost("/api/v1/auth/verify-email", null, Map.of("token", token)).andExpect(status().isBadRequest());

        doPost("/api/v1/auth/resend-verification", null, Map.of("email", email)).andExpect(status().isAccepted());
        token = mailedToken(email);
        doPost("/api/v1/auth/verify-email", null, Map.of("token", token)).andExpect(status().isNoContent());
        doPost("/api/v1/auth/verify-email", null, Map.of("token", token)).andExpect(status().isBadRequest());
    }

    @Test
    void passwordResetWorksOnceAndSignsOutOtherDevices() throws Exception {
        Client user = newUser();
        doPost("/api/v1/auth/forgot-password", null, Map.of("email", user.email())).andExpect(status().isAccepted());
        var reset = Map.of("token", mailedToken(user.email()), "password", "a brand new password");
        doPost("/api/v1/auth/reset-password", null, reset).andExpect(status().isNoContent());
        doPost("/api/v1/auth/reset-password", null, reset).andExpect(status().isBadRequest());
        doPost("/api/v1/auth/refresh", user, null).andExpect(status().isUnauthorized());
        assertThat(login(user.email(), "a brand new password").access()).isNotNull();
    }

    @Test
    void registeringAgainDoesNotRevealTheAccount() throws Exception {
        Client user = newUser();
        doPost("/api/v1/auth/register", null,
                Map.of("email", user.email(), "password", PASSWORD, "birthDate", "1995-05-05"))
                .andExpect(status().isAccepted());
    }

    @Test
    void invalidInputIsRejected() throws Exception {
        doPost("/api/v1/auth/register", null, Map.of("email", "nope", "password", "short"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void childCannotPractiseUntilParentApproves() throws Exception {
        String email = newEmail();
        String parent = newEmail();
        var child = Map.of("email", email, "password", PASSWORD, "birthDate", "2015-01-01");
        doPost("/api/v1/auth/register", null, child).andExpect(status().isBadRequest());

        var withParent = Map.of("email", email, "password", PASSWORD, "birthDate", "2015-01-01",
                "guardianEmail", parent);
        doPost("/api/v1/auth/register", null, withParent).andExpect(status().isAccepted());
        doPost("/api/v1/auth/verify-email", null, Map.of("token", mailedToken(email)));
        Client client = login(email, PASSWORD);
        doGet("/api/v1/me", client).andExpect(jsonPath("$.consentPending").value(true));
        doPost("/api/v1/sessions", client, Map.of("mode", "PRACTICE", "subjectId", 1))
                .andExpect(status().isForbidden());

        doPost("/api/v1/auth/consent/approve", null, Map.of("token", mailedToken(parent)))
                .andExpect(status().isNoContent());
        doGet("/api/v1/me", client).andExpect(jsonPath("$.consentPending").value(false));
    }

    @Test
    void parentRefusalDeletesTheAccount() throws Exception {
        String email = newEmail();
        String parent = newEmail();
        doPost("/api/v1/auth/register", null, Map.of("email", email, "password", PASSWORD,
                "birthDate", "2015-01-01", "guardianEmail", parent));
        doPost("/api/v1/auth/consent/refuse", null, Map.of("token", mailedToken(parent)))
                .andExpect(status().isNoContent());
        assertThat(users.findByEmail(email)).isEmpty();
    }

    @Test
    void deletingAnAccountRemovesItsData() throws Exception {
        Client user = newUser();
        long id = users.findByEmail(user.email()).orElseThrow().getId();
        long questionId = body(doPost("/api/v1/sessions", user, Map.of("mode", "PRACTICE", "subjectId", 1)))
                .path("id").asLong();
        assertThat(questionId).isPositive();
        long question = body(doGet("/api/v1/sessions/" + questionId + "/next", user))
                .path("item").path("questionId").asLong();
        doPost("/api/v1/reports", user, Map.of("questionId", question, "reason", "OTHER"))
                .andExpect(status().isCreated());
        doGet("/api/v1/me/export", user)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.account.email").value(user.email()))
                .andExpect(jsonPath("$.sessions.length()").value(1))
                .andExpect(jsonPath("$.reports.length()").value(1));

        doDelete("/api/v1/me", user, Map.of("password", "wrong password")).andExpect(status().isForbidden());
        doDelete("/api/v1/me", user, Map.of("password", PASSWORD)).andExpect(status().isNoContent());

        assertThat(users.findById(id)).isEmpty();
        assertThat(reports.findByUserId(id)).isEmpty();
        doGet("/api/v1/me", user).andExpect(status().isUnauthorized());
        doPost("/api/v1/auth/refresh", user, null).andExpect(status().isUnauthorized());
    }

    @Test
    void retentionRemovesStaleUnverifiedAccounts() throws Exception {
        String email = newEmail();
        doPost("/api/v1/auth/register", null,
                Map.of("email", email, "password", PASSWORD, "birthDate", "1990-01-01"));
        retention.run();
        assertThat(users.findByEmail(email)).isPresent();
        clock.advance(Duration.ofDays(8));
        retention.run();
        assertThat(users.findByEmail(email)).isEmpty();
    }
}
