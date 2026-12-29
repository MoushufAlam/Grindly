package app.grindly.practice;

import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.Setter;

@Entity
@Getter
@Setter
public class StudySession {
    public enum Mode { PRACTICE, VIVA, CRAM, REVISION }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long userId;
    @Enumerated(EnumType.STRING)
    private Mode mode;
    private String title;
    private boolean quick;
    /** The fields below belong to a timed viva; the level is null in any other session. */
    private Integer startLevel;
    private Integer level;
    private Integer minutes;
    private int streak;
    private int secondsUsed;
    private Instant lastSeenAt;
    private Long subjectId;
    private Long topicId;
    private boolean pile;
    private Instant createdAt;
    private Instant completedAt;

    public boolean isTimed() {
        return minutes != null;
    }

    /** The answers flow on by themselves and are marked by the AI. */
    public boolean isViva() {
        return mode == Mode.VIVA || mode == Mode.CRAM;
    }
}
