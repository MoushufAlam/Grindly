package app.grindly.practice;

import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface AttemptRepository extends JpaRepository<Attempt, Long> {
    Optional<Attempt> findByIdAndUserId(Long id, Long userId);

    @Query("select a from Attempt a where a.item.session.id = :sessionId")
    List<Attempt> forSession(Long sessionId);

    @Query(value = "select a from Attempt a join fetch a.item i join fetch i.question q join fetch q.topic t "
            + "join fetch t.subject left join fetch i.followUp where a.userId = :userId "
            + "order by a.createdAt desc, a.id desc",
            countQuery = "select count(a) from Attempt a where a.userId = :userId")
    Page<Attempt> history(Long userId, Pageable pageable);

    @Query("select a.item.session.id from Attempt a where a.id = :id and a.userId = :userId")
    Optional<Long> sessionIdOf(Long id, Long userId);

    /** Latest rating of each main question per topic: KNEW counts 1, PARTLY half, DIDNT nothing. */
    @Query(nativeQuery = true, value = """
            select t.id as "topicId", s.name as "subject", t.name as "topic", count(*) as "questions",
                   avg(case l.rating when 'KNEW' then 1.0 when 'PARTLY' then 0.5 else 0.0 end) as "score"
            from (select distinct on (a.question_id) a.question_id, a.rating
                  from attempt a join session_item i on i.id = a.item_id
                  where a.user_id = :userId and a.rating is not null and i.follow_up_id is null and i.asked_text is null
                  order by a.question_id, a.created_at desc, a.id desc) l
            join question q on q.id = l.question_id
            join topic t on t.id = q.topic_id
            join subject s on s.id = t.subject_id
            group by t.id, s.name, t.name
            order by 5, t.name""")
    List<TopicScoreRow> topicScores(Long userId);

    interface TopicScoreRow {
        Long getTopicId();

        String getSubject();

        String getTopic();

        long getQuestions();

        double getScore();
    }
}
