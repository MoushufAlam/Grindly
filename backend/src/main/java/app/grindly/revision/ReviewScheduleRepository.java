package app.grindly.revision;

import app.grindly.content.Question;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ReviewScheduleRepository extends JpaRepository<ReviewSchedule, Long> {
    Optional<ReviewSchedule> findByUserIdAndQuestionId(Long userId, Long questionId);

    List<ReviewSchedule> findByUserId(Long userId);

    @Query("select r.questionId from ReviewSchedule r, Question q where q.id = r.questionId and r.userId = :userId "
            + "and r.dueAt <= :now and q.hidden = false and q.status in :statuses order by r.dueAt, r.id")
    List<Long> due(Long userId, Instant now, Collection<Question.Status> statuses, Limit limit);

    @Query("select count(r) from ReviewSchedule r, Question q where q.id = r.questionId and r.userId = :userId "
            + "and r.dueAt <= :now and q.hidden = false and q.status in :statuses")
    long countDue(Long userId, Instant now, Collection<Question.Status> statuses);
}
