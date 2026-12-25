package app.grindly.admin;

import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.Setter;

@Entity
@Getter
@Setter
public class Report {
    public enum Reason { WRONG_QUESTION, WRONG_ANSWER, UNFAIR_MARKING, OTHER }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long userId;
    private Long questionId;
    @Enumerated(EnumType.STRING)
    private Reason reason;
    private String details;
    private Instant createdAt;
    private Instant resolvedAt;
}
