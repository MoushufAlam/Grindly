package app.grindly.ai;

import java.util.Locale;
import java.util.stream.Collectors;

/** For tests and offline demos: a point is covered if the answer contains its text. */
public class MockEvaluator implements AnswerEvaluator {
    @Override
    public Result evaluate(Request request) {
        String answer = request.answer().toLowerCase(Locale.ROOT);
        return new Result(request.keyPoints().stream()
                .filter(p -> answer.contains(p.text().toLowerCase(Locale.ROOT)))
                .map(Point::id)
                .collect(Collectors.toSet()), "Okay, thank you.", "Mock tip", null);
    }
}
