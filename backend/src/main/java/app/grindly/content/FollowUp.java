package app.grindly.content;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Getter
@Setter
public class FollowUp {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Question question;
    /** Null for a "go deeper" question. */
    @ManyToOne(fetch = FetchType.LAZY)
    private KeyPoint keyPoint;
    private String text;
    private String answer;
    private int position;
}
