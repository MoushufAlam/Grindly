package app.grindly.content;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface QuestionRepository extends JpaRepository<Question, Long> {

    Optional<Question> findByExternalId(String externalId);

    /** A topic with its visible question count. */
    record TopicCount(Long subjectId, String subject, Long topicId, String topic, long questions) {}

    @Query("select new app.grindly.content.QuestionRepository$TopicCount(s.id, s.name, t.id, t.name, count(q)) "
            + "from Question q join q.topic t join t.subject s "
            + "where q.hidden = false and q.status in :statuses "
            + "group by s.id, s.name, t.id, t.name order by s.name, t.name")
    List<TopicCount> topicCounts(Collection<Question.Status> statuses);

    /**
     * Visible question ids for a new session: ones this user has never tried come first,
     * then the longest ago, in random order among equals.
     */
    @Query(nativeQuery = true, value = """
            select q.id from question q
            join topic t on t.id = q.topic_id
            left join (select question_id, max(created_at) as last from attempt
                       where user_id = :userId group by question_id) a on a.question_id = q.id
            where q.hidden = false and q.status in (:statuses)
              and (cast(:subjectId as bigint) is null or t.subject_id = :subjectId)
              and (cast(:topicId as bigint) is null or q.topic_id = :topicId)
              and (cast(:difficulty as varchar) is null or q.difficulty = :difficulty)
              and (:importantOnly = false or q.important)
            order by a.last asc nulls first, random()
            limit :size""")
    List<Long> pick(Long userId, Collection<String> statuses, Long subjectId, Long topicId, String difficulty,
            boolean importantOnly, int size);

    @Query(value = "select q from Question q join fetch q.topic t join fetch t.subject order by q.externalId",
            countQuery = "select count(q) from Question q")
    Page<Question> pageWithTopic(Pageable pageable);
}
