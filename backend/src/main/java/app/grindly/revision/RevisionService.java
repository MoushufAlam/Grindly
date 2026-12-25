package app.grindly.revision;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * A missed question comes back after 1 day. Each time it is known when due, the gap grows to
 * 3, 7, 14 and 30 days, and after that it leaves the schedule. Any miss goes back to 1 day.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class RevisionService {
    static final int[] DAYS = {1, 3, 7, 14, 30};

    private final ReviewScheduleRepository schedules;
    private final Clock clock;

    public void record(Long userId, Long questionId, boolean knew) {
        Instant now = clock.instant();
        ReviewSchedule schedule = schedules.findByUserIdAndQuestionId(userId, questionId).orElse(null);
        if (!knew) {
            if (schedule == null) {
                schedule = new ReviewSchedule();
                schedule.setUserId(userId);
                schedule.setQuestionId(questionId);
            }
            schedule.setStage(0);
            schedule.setDueAt(now.plus(Duration.ofDays(DAYS[0])));
            schedules.save(schedule);
        } else if (schedule != null && !schedule.getDueAt().isAfter(now)) {
            // Knowing it early (for example by cramming) does not count.
            int next = schedule.getStage() + 1;
            if (next >= DAYS.length) {
                schedules.delete(schedule);
            } else {
                schedule.setStage(next);
                schedule.setDueAt(now.plus(Duration.ofDays(DAYS[next])));
            }
        }
    }
}
