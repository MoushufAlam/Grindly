package app.grindly.practice;

import app.grindly.content.FollowUp;
import app.grindly.content.Question;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

/** One thing to answer in a session: a question, or a follow-up to it. */
@Entity
@Getter
@Setter
public class SessionItem {
    /** Gap between question positions, leaving room to insert follow-ups. */
    public static final int STEP = 10;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private StudySession session;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Question question;
    @ManyToOne(fetch = FetchType.LAZY)
    private FollowUp followUp;
    private int position;
}
