package app.grindly.progress;

import app.grindly.auth.CurrentUser;
import app.grindly.content.ContentService;
import app.grindly.practice.Attempt;
import app.grindly.practice.AttemptRepository;
import app.grindly.practice.StudySessionRepository;
import app.grindly.revision.PileService;
import app.grindly.revision.ReviewScheduleRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ProgressService {
    /** A topic is weak when the student knows less than this share of what they tried. */
    static final double WEAK_BELOW = 0.7;

    private final AttemptRepository attempts;
    private final StudySessionRepository sessions;
    private final ReviewScheduleRepository schedules;
    private final PileService pile;
    private final ContentService content;
    private final Clock clock;

    public record Continue(Long sessionId, String title, String mode) {}

    public record WeakTopic(Long topicId, String subject, String topic, long questions, int percent) {}

    public record Overview(Continue continueSession, long revisionDue, long pile, List<WeakTopic> weakTopics) {}

    public record HistoryRow(Long attemptId, Long questionId, String topic, String question, String rating, Instant at,
            boolean saved) {}

    public record History(List<HistoryRow> items, int page, int pages) {}

    public Overview overview(CurrentUser user) {
        Continue open = sessions.findFirstByUserIdAndCompletedAtIsNullOrderByCreatedAtDesc(user.id())
                .map(s -> new Continue(s.getId(), s.getTitle(), s.getMode().name()))
                .orElse(null);
        List<WeakTopic> weak = attempts.topicScores(user.id()).stream()
                .filter(r -> r.getScore() < WEAK_BELOW)
                .limit(5)
                .map(r -> new WeakTopic(r.getTopicId(), r.getSubject(), r.getTopic(), r.getQuestions(),
                        (int) Math.round(r.getScore() * 100)))
                .toList();
        return new Overview(open, schedules.countDue(user.id(), clock.instant(), content.visibleStatuses()),
                pile.size(user.id()), weak);
    }

    public History history(CurrentUser user, int page) {
        var result = attempts.history(user.id(), PageRequest.of(page, 20));
        Set<Long> saved = pile.savedIds(user.id());
        return new History(result.stream().map(a -> row(a, saved)).toList(), page, result.getTotalPages());
    }

    private static HistoryRow row(Attempt a, Set<Long> saved) {
        var item = a.getItem();
        var question = item.getQuestion();
        return new HistoryRow(a.getId(), question.getId(), question.getTopic().getName(),
                item.text(),
                a.getRating() == null ? null : a.getRating().name(), a.getCreatedAt(),
                saved.contains(question.getId()));
    }
}
