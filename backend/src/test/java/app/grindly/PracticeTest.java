package app.grindly;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import app.grindly.admin.AdminPromoter;
import app.grindly.auth.AppUser;
import app.grindly.auth.UserRepository;
import app.grindly.content.ContentImporter;
import app.grindly.content.QuestionRepository;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;

class PracticeTest extends ApiTest {
    @Autowired UserRepository users;
    @Autowired QuestionRepository questions;
    @Autowired ContentImporter importer;

    private long subjectId(Client user) throws Exception {
        return body(doGet("/api/v1/subjects", user)).get(0).path("id").asLong();
    }

    private long start(Client user, String mode) throws Exception {
        return body(doPost("/api/v1/sessions", user, Map.of("mode", mode, "subjectId", subjectId(user)))
                .andExpect(status().isCreated())).path("id").asLong();
    }

    private JsonNode next(Client user, long session) throws Exception {
        return body(doGet("/api/v1/sessions/" + session + "/next", user).andExpect(status().isOk()));
    }

    private JsonNode answer(Client user, long session, JsonNode next) throws Exception {
        return body(doPost("/api/v1/sessions/" + session + "/attempts", user,
                Map.of("itemId", next.path("item").path("itemId").asLong(), "answer", "my answer"))
                .andExpect(status().isOk()));
    }

    private void rate(Client user, JsonNode feedback, String rating) throws Exception {
        doPatch("/api/v1/attempts/" + feedback.path("attemptId").asLong() + "/self-rating", user,
                Map.of("rating", rating)).andExpect(status().isNoContent());
    }

    @Test
    void answerIsHiddenUntilSubmittedAndSessionHasNoRepeats() throws Exception {
        Client user = newUser();
        long session = start(user, "PRACTICE");
        var seen = new HashSet<Long>();
        for (JsonNode next = next(user, session); !next.path("done").asBoolean(); next = next(user, session)) {
            assertThat(next.toString()).doesNotContain("modelAnswer").doesNotContain("keyPoints")
                    .doesNotContain("A unique, non-null").doesNotContain("A reference to a key");
            assertThat(seen.add(next.path("item").path("questionId").asLong())).isTrue();
            JsonNode feedback = answer(user, session, next);
            assertThat(feedback.path("modelAnswer").asString("")).isNotBlank();
            // A reload before rating brings back the same answer and feedback.
            assertThat(next(user, session).path("feedback").path("attemptId").asLong())
                    .isEqualTo(feedback.path("attemptId").asLong());
            rate(user, feedback, "KNEW");
        }
        // The draft question is not served.
        assertThat(seen).hasSize(2);
    }

    @Test
    void anotherUsersSessionAndAttemptAreNotFound() throws Exception {
        Client owner = newUser();
        Client other = newUser();
        long session = start(owner, "PRACTICE");
        JsonNode next = next(owner, session);
        doGet("/api/v1/sessions/" + session + "/next", other).andExpect(status().isNotFound());
        doGet("/api/v1/sessions/" + session + "/summary", other).andExpect(status().isNotFound());
        doPost("/api/v1/sessions/" + session + "/attempts", other,
                Map.of("itemId", next.path("item").path("itemId").asLong(), "answer", "x"))
                .andExpect(status().isNotFound());
        JsonNode feedback = answer(owner, session, next);
        doPatch("/api/v1/attempts/" + feedback.path("attemptId").asLong() + "/self-rating", other,
                Map.of("rating", "KNEW")).andExpect(status().isNotFound());
    }

    @Test
    void practiceNeedsLogin() throws Exception {
        doGet("/api/v1/subjects", null).andExpect(status().isUnauthorized());
        doGet("/api/v1/progress", null).andExpect(status().isUnauthorized());
    }

    private JsonNode answerKeysQuestion(Client user, long session, List<String> coveredCodes) throws Exception {
        // Work through the viva until the primary key question (t-1) is current.
        JsonNode next = next(user, session);
        while (!next.path("item").path("question").asString("").equals("What is a primary key?")) {
            rate(user, answer(user, session, next), "KNEW");
            next = next(user, session);
        }
        JsonNode feedback = answer(user, session, next);
        var covered = feedback.path("keyPoints").valueStream()
                .filter(p -> coveredCodes.contains(p.path("text").asString("")))
                .map(p -> p.path("id").asLong()).toList();
        doPatch("/api/v1/attempts/" + feedback.path("attemptId").asLong() + "/self-rating", user,
                Map.of("rating", "PARTLY", "coveredPointIds", covered)).andExpect(status().isNoContent());
        return next(user, session);
    }

    @Test
    void vivaAsksTheFollowUpForAMissedPoint() throws Exception {
        Client user = newUser();
        long session = start(user, "VIVA");
        JsonNode next = answerKeysQuestion(user, session, List.of("unique"));
        assertThat(next.path("item").path("followUp").asBoolean()).isTrue();
        assertThat(next.path("item").path("question").asString("")).isEqualTo("Why not null?");
    }

    @Test
    void vivaGoesDeeperWhenEverythingWasCovered() throws Exception {
        Client user = newUser();
        long session = start(user, "VIVA");
        JsonNode next = answerKeysQuestion(user, session, List.of("unique", "not null"));
        assertThat(next.path("item").path("question").asString("")).isEqualTo("Can it span columns?");
    }

    @Test
    void vivaAsksAtMostTwoFollowUpsAndSummarises() throws Exception {
        Client user = newUser();
        long session = start(user, "VIVA");
        JsonNode next = answerKeysQuestion(user, session, List.of());
        int followUps = 0;
        while (!next.path("done").asBoolean()) {
            if (next.path("item").path("followUp").asBoolean()) {
                followUps++;
            }
            rate(user, answer(user, session, next), "KNEW");
            next = next(user, session);
        }
        assertThat(followUps).isEqualTo(2);
        doGet("/api/v1/sessions/" + session + "/summary", user)
                .andExpect(jsonPath("$.partly").value(1))
                .andExpect(jsonPath("$.knew").value(3));
    }

    private int due(Client user) throws Exception {
        return body(doGet("/api/v1/progress", user)).path("revisionDue").asInt();
    }

    private Client afterLogin(Client user) throws Exception {
        return login(user.email(), PASSWORD);
    }

    @Test
    void revisionReturnsAfter1Then3DaysAndAMissResets() throws Exception {
        Client user = newUser();
        long session = body(doPost("/api/v1/sessions", user,
                Map.of("mode", "PRACTICE", "subjectId", subjectId(user), "difficulty", "EASY"))).path("id").asLong();
        rate(user, answer(user, session, next(user, session)), "DIDNT");
        assertThat(due(user)).isZero();

        int[] gaps = {1, 3, 7, 14, 30};
        for (int i = 0; i < gaps.length; i++) {
            clock.advance(Duration.ofDays(gaps[i]).minusMinutes(1));
            user = afterLogin(user);
            assertThat(due(user)).as("before day %s", gaps[i]).isZero();
            clock.advance(Duration.ofMinutes(1));
            assertThat(due(user)).as("on day %s", gaps[i]).isEqualTo(1);
            long revision = body(doPost("/api/v1/sessions", user, Map.of("mode", "REVISION"))).path("id").asLong();
            // Miss it once at the third step: it goes back to one day.
            boolean miss = i == 2;
            rate(user, answer(user, revision, next(user, revision)), miss ? "PARTLY" : "KNEW");
            if (miss) {
                clock.advance(Duration.ofDays(1));
                user = afterLogin(user);
                assertThat(due(user)).isEqualTo(1);
                break;
            }
        }
    }

    @Test
    void progressShowsWeakTopicsContinueAndHistory() throws Exception {
        Client user = newUser();
        long session = start(user, "PRACTICE");
        rate(user, answer(user, session, next(user, session)), "DIDNT");
        doGet("/api/v1/progress", user)
                .andExpect(jsonPath("$.continueSession.sessionId").value(session))
                .andExpect(jsonPath("$.weakTopics[0].topic").value("Keys"))
                .andExpect(jsonPath("$.weakTopics[0].percent").value(0));
        rate(user, answer(user, session, next(user, session)), "KNEW");
        doGet("/api/v1/progress", user)
                .andExpect(jsonPath("$.continueSession").isEmpty())
                .andExpect(jsonPath("$.weakTopics[0].percent").value(50));
        doGet("/api/v1/progress/history", user).andExpect(jsonPath("$.items.length()").value(2));
    }

    @Test
    void onlyAdminsReachAdminAndHiddenQuestionsDisappear() throws Exception {
        Client user = newUser();
        doGet("/api/v1/admin/questions", user).andExpect(status().isForbidden());
        doGet("/api/v1/admin/reports", user).andExpect(status().isForbidden());
        doPost("/api/v1/admin/import", user, null).andExpect(status().isForbidden());

        AppUser row = users.findByEmail(user.email()).orElseThrow();
        row.setRole(AppUser.Role.ADMIN);
        users.save(row);
        long question = questions.findByExternalId("t-2").orElseThrow().getId();
        doPost("/api/v1/reports", user, Map.of("questionId", question, "reason", "WRONG_ANSWER", "details", "typo"));
        JsonNode report = body(doGet("/api/v1/admin/reports", user)).path("items").get(0);
        assertThat(report.path("reason").asString("")).isNotBlank();
        doPost("/api/v1/admin/reports/" + report.path("id").asLong() + "/resolve", user, null)
                .andExpect(status().isNoContent());
        doPatch("/api/v1/admin/questions/" + question, user, Map.of("hidden", true))
                .andExpect(status().isNoContent());
        try {
            doGet("/api/v1/subjects", user).andExpect(jsonPath("$[0].topics[0].questions").value(1));
        } finally {
            doPatch("/api/v1/admin/questions/" + question, user, Map.of("hidden", false));
        }
    }

    @Test
    void adminPromotionCommandIsNotAvailableInTheWebApp(@Autowired org.springframework.context.ApplicationContext c) {
        assertThat(c.getBeanNamesForType(AdminPromoter.class)).isEmpty();
    }

    @Test
    void reimportMakesNoDuplicates() {
        long before = questions.count();
        importer.importDirectory(Path.of("src/test/resources/content"));
        assertThat(questions.count()).isEqualTo(before);
    }

    @Test
    void badFilesAreRejectedWithAReason(@TempDir Path dir) throws Exception {
        Files.writeString(dir.resolve("bad.json"), """
                [{"id":"x-1","subject":"DBMS","topic":"Keys","difficulty":"extreme","question":"Q","modelAnswer":"A",
                  "keyPoints":[{"id":"k1","text":"one"}],"followUps":[{"keyPoint":"k9","question":"q","answer":"a"}],
                  "source":"original","status":"draft"}]""");
        long before = questions.count();
        assertThat(org.junit.jupiter.api.Assertions.assertThrows(ContentImporter.InvalidContent.class,
                () -> importer.importDirectory(dir)).getMessage())
                .contains("bad.json [x-1]", "difficulty", "2 to 5", "unknown keyPoint k9");
        Files.writeString(dir.resolve("bad.json"), "not json");
        org.junit.jupiter.api.Assertions.assertThrows(ContentImporter.InvalidContent.class,
                () -> importer.importDirectory(dir));
        assertThat(questions.count()).isEqualTo(before);
    }
}
