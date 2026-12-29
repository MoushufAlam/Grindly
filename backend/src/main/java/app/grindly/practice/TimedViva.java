package app.grindly.practice;

import app.grindly.ai.AnswerEvaluator;
import app.grindly.ai.AnswerEvaluator.Manner;
import app.grindly.content.ContentService;
import app.grindly.content.FollowUpRepository;
import app.grindly.content.Question;
import app.grindly.content.QuestionRepository;
import app.grindly.viva.FollowUpPlanner;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * A viva that lasts a chosen time instead of a number of questions. Each next question is picked only when it is
 * needed, so it can follow how the student is doing. When the time is used the answer in progress still counts.
 */
@Component
@RequiredArgsConstructor
class TimedViva {
    /** No answer takes longer than this. Anything more means the student walked away. */
    private static final Duration LONGEST_TURN = Duration.ofMinutes(3);

    private final SessionItemRepository items;
    private final QuestionRepository questions;
    private final FollowUpRepository followUps;
    private final ContentService content;
    private final Clock clock;

    /** Starts the clock when the student joins or comes back to the call. */
    void join(StudySession session) {
        session.setLastSeenAt(clock.instant());
    }

    /** Adds the time since the clock was last read. */
    void countTime(StudySession session) {
        Instant now = clock.instant();
        if (session.getLastSeenAt() != null) {
            Duration passed = Duration.between(session.getLastSeenAt(), now);
            session.setSecondsUsed(session.getSecondsUsed()
                    + (int) (passed.compareTo(LONGEST_TURN) > 0 ? LONGEST_TURN : passed).toSeconds());
        }
        session.setLastSeenAt(now);
    }

    static int secondsLeft(StudySession session) {
        return Math.max(0, session.getMinutes() * 60 - session.getSecondsUsed());
    }

    static boolean mayAsk(SessionItem item) {
        return secondsLeft(item.getSession()) > 0 && item.depth() < Ladder.digs(item.getSession().getLevel());
    }

    static Manner manner(StudySession session) {
        return session.getLevel() <= 2 ? Manner.GENTLE : session.getLevel() >= 4 ? Manner.GRILL : Manner.PLAIN;
    }

    /** Moves the level, then digs deeper, moves on, or ends. Returns false when the viva is over. */
    boolean advance(SessionItem item, Attempt.Rating rating, Set<Long> missed, AnswerEvaluator.Ask ask) {
        StudySession session = item.getSession();
        var place = Ladder.after(new Ladder.Place(session.getLevel(), session.getStreak()), rating,
                item.isFollowUp());
        session.setLevel(place.level());
        session.setStreak(place.streak());
        if (secondsLeft(session) == 0) {
            return false;
        }
        return digDeeper(item, rating, missed, ask) || addQuestion(session);
    }

    private boolean digDeeper(SessionItem item, Attempt.Rating rating, Set<Long> missed, AnswerEvaluator.Ask ask) {
        boolean lost = rating == Attempt.Rating.DIDNT;
        // One stepping stone is a help. More of the same, when they are lost, is not.
        if (!mayAsk(item) || (lost && item.isFollowUp())) {
            return false;
        }
        SessionItem next = item.followUpAt(item.getPosition() + 1);
        if (ask != null) {
            next.setAskedText(ask.question());
            next.setAskedAnswer(ask.answer());
        } else {
            // Without the AI, the written follow-ups do, but only on the main question and not for a beginner.
            if (item.isFollowUp() || lost || item.getSession().getLevel() == Ladder.LOWEST) {
                return false;
            }
            var written = FollowUpPlanner.plan(
                    followUps.findByQuestionIdOrderByPosition(item.getQuestion().getId()), missed);
            if (written.isEmpty()) {
                return false;
            }
            next.setFollowUp(written.getFirst());
        }
        items.save(next);
        return true;
    }

    /** Returns false when every question has been asked. */
    boolean addQuestion(StudySession session) {
        items.flush();
        List<SessionItem> asked = items.forSession(session.getId());
        int number = (int) asked.stream().filter(i -> !i.isFollowUp()).count();
        List<String> statuses = content.visibleStatuses().stream().map(Enum::name).toList();
        // From External upwards, every other question makes them use what they know.
        boolean applied = session.getLevel() >= 3 && number % 2 == 0;
        for (Question.Difficulty difficulty : Ladder.difficulties(session.getLevel(), number)) {
            var found = questions.nextFor(session.getId(), session.getUserId(), statuses, session.getSubjectId(),
                    session.getTopicId(), session.isPile(), difficulty.name(), applied);
            if (found.isPresent()) {
                SessionItem item = new SessionItem();
                item.setSession(session);
                item.setQuestion(questions.getReferenceById(found.get()));
                item.setPosition(number * SessionItem.STEP);
                items.save(item);
                return true;
            }
        }
        return false;
    }
}
