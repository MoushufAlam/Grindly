package app.grindly.ai;

import java.util.List;
import java.util.Set;

/** Says which key points an answer covers. It never decides the score. */
public interface AnswerEvaluator {
    record Point(long id, String text) {}

    record Request(String question, List<Point> keyPoints, String answer) {}

    record Result(Set<Long> coveredIds, String tip) {}

    /** Throws on any failure; the caller then falls back to self-rating. */
    Result evaluate(Request request);
}
