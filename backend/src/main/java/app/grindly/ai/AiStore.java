package app.grindly.ai;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Optional;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
class AiStore {
    private final JdbcClient db;

    /** Counts one call and returns false once the user is over the daily limit. */
    boolean takeQuota(long userId, LocalDate day, int limit) {
        return db.sql("""
                        insert into ai_usage (user_id, day, calls) values (?, ?, 1)
                        on conflict (user_id, day) do update set calls = ai_usage.calls + 1
                        where ai_usage.calls < ?""")
                .params(userId, java.sql.Date.valueOf(day), limit)
                .update() == 1;
    }

    Optional<AnswerEvaluator.Result> cached(String key) {
        return db.sql("select covered_ids, reply, tip, ask_text, ask_answer from ai_cache where cache_key = ?")
                .param(key)
                .query((rs, i) -> new AnswerEvaluator.Result(
                        Arrays.stream(rs.getString(1).split(","))
                                .filter(s -> !s.isEmpty())
                                .map(Long::valueOf)
                                .collect(Collectors.toSet()),
                        rs.getString(2),
                        rs.getString(3),
                        rs.getString(4) == null ? null : new AnswerEvaluator.Ask(rs.getString(4), rs.getString(5))))
                .optional();
    }

    void cache(String key, AnswerEvaluator.Result result, Instant now) {
        db.sql("insert into ai_cache (cache_key, covered_ids, reply, tip, ask_text, ask_answer, created_at) "
                + "values (?, ?, ?, ?, ?, ?, ?) on conflict do nothing")
                .params(key, result.coveredIds().stream().map(String::valueOf).collect(Collectors.joining(",")),
                        result.reply(), result.tip(),
                        result.ask() == null ? null : result.ask().question(),
                        result.ask() == null ? null : result.ask().answer(), Timestamp.from(now))
                .update();
    }
}
