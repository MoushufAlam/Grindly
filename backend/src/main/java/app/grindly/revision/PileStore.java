package app.grindly.revision;

import app.grindly.content.Question;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** The revision pile: questions the student saved, and the ones they missed. */
@Repository
@RequiredArgsConstructor
class PileStore {
    /** Due ones first, then saved ones, then missed ones that are not due yet. */
    private static final String PILE = """
            from question q
            join topic t on t.id = q.topic_id
            join subject s on s.id = t.subject_id
            left join saved_question k on k.question_id = q.id and k.user_id = :user
            left join review_schedule r on r.question_id = q.id and r.user_id = :user
            where (k.user_id is not null or r.id is not null) and not q.hidden and q.status in (:statuses)
            """;
    private static final String ORDER = """
            order by (r.due_at is not null and r.due_at <= :now) desc, (k.user_id is not null) desc,
                     r.due_at, k.created_at, q.id
            limit :limit""";

    private final JdbcClient db;

    List<PileService.Row> list(Long user, Collection<Question.Status> statuses, Instant now, int limit) {
        return db.sql("select q.id, q.text, t.name, s.name, k.user_id is not null, r.id is not null, "
                        + "coalesce(r.due_at <= :now, false) " + PILE + ORDER)
                .param("user", user).param("statuses", names(statuses)).param("now", Timestamp.from(now))
                .param("limit", limit)
                .query((rs, i) -> new PileService.Row(rs.getLong(1), rs.getString(2), rs.getString(3),
                        rs.getString(4), rs.getBoolean(5), rs.getBoolean(6), rs.getBoolean(7)))
                .list();
    }

    long count(Long user, Collection<Question.Status> statuses) {
        return db.sql("select count(*) " + PILE)
                .param("user", user).param("statuses", names(statuses))
                .query(Long.class).single();
    }

    Set<Long> savedIds(Long user) {
        return new HashSet<>(db.sql("select question_id from saved_question where user_id = :user")
                .param("user", user).query(Long.class).list());
    }

    /** Returns false when there is no such question to save. */
    boolean save(Long user, Long question, Collection<Question.Status> statuses, Instant now) {
        db.sql("""
                        insert into saved_question (user_id, question_id, created_at)
                        select :user, id, :now from question
                        where id = :question and not hidden and status in (:statuses)
                        on conflict do nothing""")
                .param("user", user).param("question", question).param("now", Timestamp.from(now))
                .param("statuses", names(statuses)).update();
        return savedIds(user).contains(question);
    }

    void unsave(Long user, Long question) {
        db.sql("delete from saved_question where user_id = :user and question_id = :question")
                .param("user", user).param("question", question).update();
    }

    void forgetMiss(Long user, Long question) {
        db.sql("delete from review_schedule where user_id = :user and question_id = :question")
                .param("user", user).param("question", question).update();
    }

    private static List<String> names(Collection<Question.Status> statuses) {
        return statuses.stream().map(Enum::name).toList();
    }
}
