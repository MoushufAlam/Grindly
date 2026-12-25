package app.grindly.admin;

import app.grindly.auth.CurrentUser;
import app.grindly.content.ContentImporter;
import app.grindly.content.Question;
import app.grindly.content.QuestionRepository;
import app.grindly.shared.ApiException;
import app.grindly.shared.AppProperties;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class AdminService {
    private static final Logger log = LoggerFactory.getLogger(AdminService.class);

    private final ReportRepository reports;
    private final QuestionRepository questions;
    private final ContentImporter importer;
    private final AppProperties props;
    private final Clock clock;

    public record QuestionRow(Long id, String externalId, String subject, String topic, String question,
            String status, boolean hidden) {}

    public record ReportRow(Long id, Long questionId, String externalId, String question, String reason,
            String details, Instant createdAt, boolean hidden) {}

    public record Page<T>(List<T> items, int page, int pages) {}

    public void report(CurrentUser user, Long questionId, Report.Reason reason, String details) {
        if (!questions.existsById(questionId)) {
            throw ApiException.notFound();
        }
        Report report = new Report();
        report.setUserId(user.id());
        report.setQuestionId(questionId);
        report.setReason(reason);
        report.setDetails(details == null || details.isBlank() ? null : details.strip());
        report.setCreatedAt(clock.instant());
        reports.save(report);
    }

    @Transactional(readOnly = true)
    public Page<QuestionRow> questions(int page) {
        var result = questions.pageWithTopic(PageRequest.of(page, 25));
        return new Page<>(result.stream().map(q -> new QuestionRow(q.getId(), q.getExternalId(),
                q.getTopic().getSubject().getName(), q.getTopic().getName(), q.getText(), q.getStatus().name(),
                q.isHidden())).toList(), page, result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public Page<ReportRow> openReports(int page) {
        var result = reports.findByResolvedAtIsNull(PageRequest.of(page, 25, Sort.by("createdAt")));
        Map<Long, Question> byId = questions
                .findAllById(result.stream().map(Report::getQuestionId).toList()).stream()
                .collect(Collectors.toMap(Question::getId, Function.identity()));
        return new Page<>(result.stream().map(r -> {
            Question q = byId.get(r.getQuestionId());
            return new ReportRow(r.getId(), q.getId(), q.getExternalId(), q.getText(), r.getReason().name(),
                    r.getDetails(), r.getCreatedAt(), q.isHidden());
        }).toList(), page, result.getTotalPages());
    }

    public void setHidden(CurrentUser admin, Long questionId, boolean hidden) {
        questions.findById(questionId).orElseThrow(ApiException::notFound).setHidden(hidden);
        log.info("Admin {} set question {} hidden={}", admin.id(), questionId, hidden);
    }

    public void resolve(Long reportId) {
        reports.findById(reportId).orElseThrow(ApiException::notFound).setResolvedAt(clock.instant());
    }

    /** The importer manages its own transaction. */
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public int reimport() {
        try {
            return importer.importDirectory(Path.of(props.content().dir()));
        } catch (ContentImporter.InvalidContent e) {
            throw ApiException.badRequest(e.getMessage());
        }
    }
}
