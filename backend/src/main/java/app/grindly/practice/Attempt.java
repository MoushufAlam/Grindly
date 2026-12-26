package app.grindly.practice;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.Setter;

@Entity
@Getter
@Setter
public class Attempt {
    public enum Rating { KNEW, PARTLY, DIDNT }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    private SessionItem item;
    private Long userId;
    private Long questionId;
    private String answer;
    private String evaluator;
    private String reply;
    private String tip;
    @Enumerated(EnumType.STRING)
    private Rating rating;
    private Instant createdAt;

    @ElementCollection
    @CollectionTable(name = "attempt_point", joinColumns = @JoinColumn(name = "attempt_id"))
    private List<Point> points = new ArrayList<>();

    @Embeddable
    public record Point(@Column(name = "key_point_id") Long keyPointId, boolean covered) {}
}
