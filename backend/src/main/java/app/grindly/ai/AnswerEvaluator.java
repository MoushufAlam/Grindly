package app.grindly.ai;

import java.util.List;
import java.util.Set;

/** Says which key points an answer covers. It never decides the score. */
public interface AnswerEvaluator {
    record Point(long id, String text) {}

    record Request(String question, List<Point> keyPoints, String answer) {}

    /** reply is what the examiner says back; tip is a study hint. Either may be null. */
    record Result(Set<Long> coveredIds, String reply, String tip) {}

    /** Throws on any failure; the caller then falls back to self-rating. */
    Result evaluate(Request request);
}
