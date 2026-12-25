package app.grindly.content;

import jakarta.persistence.*;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.Setter;

@Entity
@Getter
@Setter
public class Question {
    public enum Difficulty { EASY, MEDIUM, HARD }

    public enum Status { DRAFT, APPROVED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String externalId;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Topic topic;
    @Enumerated(EnumType.STRING)
    private Difficulty difficulty;
    private boolean important;
    private String text;
    private String modelAnswer;
    private String source;
    @Enumerated(EnumType.STRING)
    private Status status;
    private boolean hidden;

    @OneToMany(mappedBy = "question", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position")
    private List<KeyPoint> keyPoints = new ArrayList<>();
}
