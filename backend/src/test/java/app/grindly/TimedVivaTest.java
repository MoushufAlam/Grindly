package app.grindly;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import app.grindly.content.QuestionRepository;
import java.time.Duration;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;
import tools.jackson.databind.JsonNode;

/** Timed vivas and the revision pile, without the AI: the student marks each answer. */
class TimedVivaTest extends ApiTest {
    @Autowired QuestionRepository questions;

    private ResultActions create(Client user, Map<String, Object> extra) throws Exception {
        var request = new java.util.HashMap<String, Object>(Map.of("mode", "VIVA", "minutes", 5,
                "subjectId", body(doGet("/api/v1/subjects", user)).get(0).path("id").asLong()));
        request.putAll(extra);
        return doPost("/api/v1/sessions", user, request);
    }

    private long start(Client user, Map<String, Object> extra) throws Exception {
        return body(create(user, extra).andExpect(status().isCreated())).path("id").asLong();
    }

    private JsonNode join(Client user, long session) throws Exception {
        return body(doPost("/api/v1/sessions/" + session + "/join", user, null).andExpect(status().isOk()));
    }

    private JsonNode turn(Client user, long session, String rating) throws Exception {
        JsonNode next = body(doGet("/api/v1/sessions/" + session + "/next", user));
        long attempt = body(doPost("/api/v1/sessions/" + session + "/attempts", user,
                Map.of("itemId", next.path("item").path("itemId").asLong(), "answer", "my answer")))
                .path("attemptId").asLong();
        doPatch("/api/v1/attempts/" + attempt + "/self-rating", user, Map.of("rating", rating))
                .andExpect(status().isNoContent());
        return body(doGet("/api/v1/sessions/" + session + "/next", user));
    }

    private long id(String externalId) {
        return questions.findByExternalId(externalId).orElseThrow().getId();
    }

    @Test
    void startsAtTheLevelAndClimbs() throws Exception {
        Client user = newUser();
        long session = start(user, Map.of("level", 1));
        JsonNode next = join(user, session);
        assertThat(next.path("level").asInt()).isEqualTo(1);
        assertThat(next.path("secondsLeft").asInt()).isEqualTo(300);
        assertThat(next.path("item").path("difficulty").asString("")).isEqualTo("EASY");
        turn(user, session, "KNEW");
        // Both questions asked and known: the bank is empty, so it ends early.
        next = turn(user, session, "KNEW");
        assertThat(next.path("level").asInt()).isEqualTo(2);
        assertThat(next.path("done").asBoolean()).isTrue();
        doGet("/api/v1/sessions/" + session + "/summary", user)
                .andExpect(jsonPath("$.startLevel").value(1)).andExpect(jsonPath("$.level").value(2));
    }

    @Test
    void endsAfterTheAnswerInProgressWhenTimeIsUp() throws Exception {
        Client user = newUser();
        long session = start(user, Map.of("level", 1));
        join(user, session);
        clock.advance(Duration.ofMinutes(2));
        assertThat(turn(user, session, "PARTLY").path("secondsLeft").asInt()).isEqualTo(180);
        clock.advance(Duration.ofMinutes(3));
        JsonNode next = turn(user, session, "PARTLY");
        assertThat(next.path("done").asBoolean()).isTrue();
        assertThat(next.path("answered").asInt()).isEqualTo(2);
        doGet("/api/v1/progress", user).andExpect(jsonPath("$.continueSession").isEmpty());
    }

    @Test
    void timeAwayFromTheCallIsNotCounted() throws Exception {
        Client user = newUser();
        long session = start(user, Map.of("level", 1));
        join(user, session);
        clock.advance(Duration.ofMinutes(10));
        assertThat(join(user, session).path("secondsLeft").asInt()).isEqualTo(300);
    }

    @Test
    void badRequestsAndOtherUsersAreRefused() throws Exception {
        Client user = newUser();
        create(user, Map.of("minutes", 7)).andExpect(status().isBadRequest());
        create(user, Map.of("level", 6)).andExpect(status().isBadRequest());
        create(user, Map.of("mode", "PRACTICE")).andExpect(status().isBadRequest());
        create(user, Map.of("pile", true)).andExpect(status().isNotFound());
        long session = start(user, Map.of());
        doPost("/api/v1/sessions/" + session + "/join", newUser(), null).andExpect(status().isNotFound());
        doPost("/api/v1/sessions/" + session + "/join", null, null).andExpect(status().isUnauthorized());
    }

    @Test
    void savedAndMissedQuestionsMakeThePile() throws Exception {
        Client user = newUser();
        String saved = "/api/v1/revision/" + id("t-2") + "/saved";
        mvc.perform(send(put(saved), user, null))
                .andExpect(status().isNoContent());
        // Saving twice is fine.
        mvc.perform(send(put(saved), user, null))
                .andExpect(status().isNoContent());
        doGet("/api/v1/revision", user)
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].question").value("What is a foreign key?"))
                .andExpect(jsonPath("$.items[0].saved").value(true));
        assertThat(doGet("/api/v1/revision", user).andReturn().getResponse().getContentAsString())
                .doesNotContain("A reference to a key");
        doGet("/api/v1/progress", user).andExpect(jsonPath("$.pile").value(1));

        // A viva on the pile asks only that one.
        long viva = start(user, Map.of("pile", true));
        JsonNode next = join(user, viva);
        assertThat(next.path("item").path("questionId").asLong()).isEqualTo(id("t-2"));
        assertThat(next.path("item").path("saved").asBoolean()).isTrue();
        assertThat(turn(user, viva, "DIDNT").path("done").asBoolean()).isTrue();

        // Missed too now, so taking the bookmark off leaves it there; removing it does not.
        doDelete(saved, user, null).andExpect(status().isNoContent());
        doGet("/api/v1/revision", user).andExpect(jsonPath("$.items[0].missed").value(true))
                .andExpect(jsonPath("$.items[0].saved").value(false));
        long practice = body(doPost("/api/v1/sessions", user, Map.of("mode", "REVISION"))
                .andExpect(status().isCreated())).path("id").asLong();
        assertThat(turn(user, practice, "KNEW").path("done").asBoolean()).isTrue();
        doDelete("/api/v1/revision/" + id("t-2"), user, null).andExpect(status().isNoContent());
        doGet("/api/v1/revision", user).andExpect(jsonPath("$.items.length()").value(0));
    }

    @Test
    void pilesArePrivateAndHoldOnlyVisibleQuestions() throws Exception {
        Client user = newUser();
        for (long question : new long[] {id("t-3"), 999_999}) {
            mvc.perform(send(put("/api/v1/revision/" + question + "/saved"), user, null)).andExpect(status().isNotFound());
        }
        mvc.perform(send(put("/api/v1/revision/" + id("t-1") + "/saved"), user, null)).andExpect(status().isNoContent());
        doGet("/api/v1/revision", newUser()).andExpect(jsonPath("$.items.length()").value(0));
        doGet("/api/v1/revision", null).andExpect(status().isUnauthorized());
    }
}
