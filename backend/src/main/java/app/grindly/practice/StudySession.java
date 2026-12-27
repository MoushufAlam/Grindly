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
    private Instant createdAt;
    private Instant completedAt;
}
