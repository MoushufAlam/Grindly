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
    /** Set when the AI examiner made this follow-up from the student's own answer. */
    private String askedText;
    private String askedAnswer;
    private int position;

    /** 0 for a question, 1 for its first follow-up, and so on. */
    public int depth() {
        return position % STEP;
    }

    SessionItem followUpAt(int position) {
        SessionItem item = new SessionItem();
        item.setSession(session);
        item.setQuestion(question);
        item.setPosition(position);
        return item;
    }

    public boolean isFollowUp() {
        return followUp != null || askedText != null;
    }

    /** The question as put to the student. */
    public String text() {
        return askedText != null ? askedText : followUp != null ? followUp.getText() : question.getText();
    }

    public String expectedAnswer() {
        return askedText != null ? askedAnswer : followUp != null ? followUp.getAnswer() : question.getModelAnswer();
    }
}
