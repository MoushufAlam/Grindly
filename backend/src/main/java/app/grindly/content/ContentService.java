package app.grindly.content;

import app.grindly.shared.AppProperties;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ContentService {
    private final QuestionRepository questions;
    private final AppProperties props;

    public record TopicDto(Long id, String name, long questions) {}

    public record SubjectDto(Long id, String name, List<TopicDto> topics) {}

    /** Draft questions are only visible where show-drafts is on (the dev profile). */
    public List<Question.Status> visibleStatuses() {
        return props.content().showDrafts()
                ? List.of(Question.Status.APPROVED, Question.Status.DRAFT)
                : List.of(Question.Status.APPROVED);
    }

    public List<SubjectDto> subjects() {
        Map<Long, SubjectDto> bySubject = new LinkedHashMap<>();
        for (var row : questions.topicCounts(visibleStatuses())) {
            bySubject.computeIfAbsent(row.subjectId(),
                            id -> new SubjectDto(id, row.subject(), new ArrayList<>()))
                    .topics().add(new TopicDto(row.topicId(), row.topic(), row.questions()));
        }
        return List.copyOf(bySubject.values());
    }
}
