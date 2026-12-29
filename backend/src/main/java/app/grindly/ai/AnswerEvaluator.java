package app.grindly.ai;

import java.util.List;
import java.util.Set;

/** Says which key points an answer covers. It never decides the score. */
public interface AnswerEvaluator {
    record Point(long id, String text) {}

    /** GENTLE helps a beginner along; GRILL pushes a strong student. */
    enum Manner { GENTLE, PLAIN, GRILL }

    /** ask: also think of a follow-up question about what the student said. */
    record Request(String question, List<Point> keyPoints, String answer, boolean ask, Manner manner) {}

    /** A follow-up question and the answer the examiner expects. */
    record Ask(String question, String answer) {}

    /** reply is what the examiner says back; tip is a study hint. All but the ids may be null. */
    record Result(Set<Long> coveredIds, String reply, String tip, Ask ask) {}

    /** Throws on any failure; the caller then falls back to self-rating. */
    Result evaluate(Request request);
}
