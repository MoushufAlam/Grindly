package app.grindly.ai;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
class VoiceStore {
    private final JdbcClient db;

    Optional<byte[]> find(String key) {
        return db.sql("select audio from voice_clip where clip_key = ?").param(key)
                .query((rs, i) -> rs.getBytes(1)).optional();
    }

    void save(String key, byte[] audio, Instant now) {
        db.sql("insert into voice_clip (clip_key, audio, created_at) values (?, ?, ?) on conflict do nothing")
                .params(key, audio, Timestamp.from(now)).update();
    }
}
