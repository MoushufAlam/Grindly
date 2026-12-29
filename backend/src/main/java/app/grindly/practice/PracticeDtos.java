package app.grindly.practice;

import app.grindly.content.Question;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Set;

public final class PracticeDtos {
    private PracticeDtos() {}

    public record NewSession(
            @NotNull StudySession.Mode mode,
            Long subjectId,
            Long topicId,
            Question.Difficulty difficulty,
            @Min(1) @Max(20) Integer size,
            // A timed viva: how hard it starts and how long it lasts. pile: only questions from the revision pile.
            @Min(1) @Max(5) Integer level,
            Integer minutes,
            Boolean pile) {}

    public record SessionCreated(Long id) {}

    public record Answer(@NotNull Long itemId, @NotNull @Size(max = 2000) String answer) {}

    public record SelfRating(@NotNull Attempt.Rating rating, @Size(max = 5) Set<@NotNull Long> coveredPointIds) {}

    /** What the student sees before submitting. Never holds the answer or key points. */
    public record ItemDto(Long itemId, Long questionId, String topic, String difficulty, String question,
            boolean followUp, boolean saved, String code) {}

    public record PointDto(Long id, String text, Boolean covered) {}

    /** Only ever built from a saved attempt. */
    public record FeedbackDto(Long attemptId, String yourAnswer, String modelAnswer, List<PointDto> keyPoints,
            String reply, String tip, boolean aiMarked, Integer score, Attempt.Rating rating) {}

    /** level, minutes and secondsLeft are only there in a timed viva, where total means nothing. */
    public record NextDto(Long sessionId, String mode, String title, boolean done, int answered, int total,
            Integer level, Integer minutes, Integer secondsLeft, ItemDto item, FeedbackDto feedback) {}

    /** fromAi: the question and its answer were written by the AI, not by us. */
    public record SummaryRow(Long questionId, String question, boolean followUp, boolean fromAi, boolean saved,
            Attempt.Rating rating, List<String> missed, int points, String yourAnswer, String modelAnswer, String code) {}

    public record SummaryDto(String mode, String title, int knew, int partly, int didnt,
            Integer startLevel, Integer level, List<SummaryRow> rows) {}
}
