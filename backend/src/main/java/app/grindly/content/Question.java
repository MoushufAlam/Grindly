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

    /** RECALL asks for a definition; the others make the student apply it. */
    public enum Style {
        RECALL, SCENARIO, TRICKY, CODE;

        /** As stored and as written in the content files. */
        @Override
        public String toString() {
            return name().toLowerCase(java.util.Locale.ROOT);
        }
    }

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
    @Convert(converter = StyleColumn.class)
    private Style style = Style.RECALL;
    private String code;
    private String modelAnswer;
    private String source;
    @Enumerated(EnumType.STRING)
    private Status status;
    private boolean hidden;

    /** The question with its snippet, for whoever has to judge an answer to it. */
    public String withCode(String asked) {
        return code == null ? asked : asked + "\n" + code;
    }

    @Converter
    static class StyleColumn implements AttributeConverter<Style, String> {
        @Override
        public String convertToDatabaseColumn(Style style) {
            return style.toString();
        }

        @Override
        public Style convertToEntityAttribute(String value) {
            return Style.valueOf(value.toUpperCase(java.util.Locale.ROOT));
        }
    }

    @OneToMany(mappedBy = "question", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position")
    private List<KeyPoint> keyPoints = new ArrayList<>();
}
