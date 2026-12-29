package app.grindly.content;

import app.grindly.shared.AppProperties;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.core.JacksonException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

/**
 * Loads content/&#42;&#42;/*.json. All files are checked first and nothing is saved if any is wrong.
 * Questions are matched by id, so importing again updates instead of duplicating.
 */
@Component
public class ContentImporter implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(ContentImporter.class);

    public record ImportPoint(String id, String text) {}

    public record ImportFollowUp(String keyPoint, String question, String answer) {}

    public record ImportQuestion(String id, String subject, String topic, String difficulty, Boolean important,
            String question, String modelAnswer, List<ImportPoint> keyPoints, List<ImportFollowUp> followUps,
            String source, String status, String style, String code) {}

    public static class InvalidContent extends RuntimeException {
        InvalidContent(List<String> problems) {
            super(String.join("\n", problems));
        }
    }

    private final JsonMapper json = JsonMapper.builder()
            .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .build();
    private final SubjectRepository subjects;
    private final TopicRepository topics;
    private final QuestionRepository questions;
    private final FollowUpRepository followUps;
    private final TransactionTemplate transaction;
    private final AppProperties props;

    ContentImporter(SubjectRepository subjects, TopicRepository topics, QuestionRepository questions,
            FollowUpRepository followUps, TransactionTemplate transaction, AppProperties props) {
        this.subjects = subjects;
        this.topics = topics;
        this.questions = questions;
        this.followUps = followUps;
        this.transaction = transaction;
        this.props = props;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (props.content().importOnStart()) {
            try {
                log.info("Imported {} questions", importDirectory(Path.of(props.content().dir())));
            } catch (InvalidContent e) {
                log.error("Content not imported:\n{}", e.getMessage());
            }
        }
    }

    public int importDirectory(Path dir) {
        if (!Files.isDirectory(dir)) {
            log.warn("Content folder {} not found", dir.toAbsolutePath());
            return 0;
        }
        List<ImportQuestion> all = new ArrayList<>();
        List<String> problems = new ArrayList<>();
        Set<String> ids = new HashSet<>();
        try (Stream<Path> files = Files.walk(dir)) {
            for (Path file : files.filter(f -> f.toString().endsWith(".json"))
                    .filter(f -> !f.getFileName().toString().endsWith(".schema.json"))
                    .sorted().toList()) {
                read(file, all, ids, problems);
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        if (!problems.isEmpty()) {
            throw new InvalidContent(problems);
        }
        transaction.executeWithoutResult(s -> all.forEach(this::save));
        return all.size();
    }

    private void read(Path file, List<ImportQuestion> all, Set<String> ids, List<String> problems) throws IOException {
        List<ImportQuestion> list;
        try {
            list = json.readValue(Files.readString(file), new TypeReference<List<ImportQuestion>>() {});
        } catch (JacksonException e) {
            problems.add(file.getFileName() + ": not valid: " + e.getOriginalMessage());
            return;
        }
        for (ImportQuestion q : list) {
            String where = file.getFileName() + " [" + (q == null ? "null" : q.id()) + "]: ";
            if (q == null) {
                problems.add(where + "empty entry");
                continue;
            }
            validate(q).forEach(p -> problems.add(where + p));
            if (q.id() != null && !ids.add(q.id())) {
                problems.add(where + "duplicate id");
            }
            all.add(q);
        }
    }

    static List<String> validate(ImportQuestion q) {
        List<String> problems = new ArrayList<>();
        required(problems, "id", q.id(), 60);
        required(problems, "subject", q.subject(), 60);
        required(problems, "topic", q.topic(), 100);
        required(problems, "question", q.question(), 1000);
        required(problems, "modelAnswer", q.modelAnswer(), 4000);
        required(problems, "source", q.source(), 200);
        if (q.difficulty() == null || !Set.of("easy", "medium", "hard").contains(q.difficulty())) {
            problems.add("difficulty must be easy, medium or hard");
        }
        if (q.status() == null || !Set.of("draft", "approved").contains(q.status())) {
            problems.add("status must be draft or approved");
        }
        if (q.style() != null && !Set.of("recall", "scenario", "tricky", "code").contains(q.style())) {
            problems.add("style must be recall, scenario, tricky or code");
        }
        if (q.code() != null && q.code().length() > 1000) {
            problems.add("code is longer than 1000");
        }
        if ("code".equals(q.style()) && (q.code() == null || q.code().isBlank())) {
            problems.add("a code question needs code");
        }
        Set<String> codes = new HashSet<>();
        if (q.keyPoints() == null || q.keyPoints().size() < 2 || q.keyPoints().size() > 5) {
            problems.add("keyPoints must have 2 to 5 entries");
        } else {
            for (ImportPoint p : q.keyPoints()) {
                if (p == null) {
                    problems.add("empty key point");
                    continue;
                }
                required(problems, "keyPoint id", p.id(), 10);
                required(problems, "keyPoint text", p.text(), 500);
                if (!codes.add(p.id())) {
                    problems.add("duplicate keyPoint id " + p.id());
                }
            }
        }
        for (ImportFollowUp f : q.followUps() == null ? List.<ImportFollowUp>of() : q.followUps()) {
            if (f == null) {
                problems.add("empty follow-up");
                continue;
            }
            required(problems, "followUp question", f.question(), 1000);
            required(problems, "followUp answer", f.answer(), 4000);
            if (f.keyPoint() != null && !codes.contains(f.keyPoint())) {
                problems.add("followUp points to unknown keyPoint " + f.keyPoint());
            }
        }
        return problems;
    }

    private static void required(List<String> problems, String field, String value, int max) {
        if (value == null || value.isBlank()) {
            problems.add(field + " is missing");
        } else if (value.length() > max) {
            problems.add(field + " is longer than " + max);
        }
    }

    private void save(ImportQuestion in) {
        Subject subject = subjects.findByName(in.subject()).orElseGet(() -> {
            Subject s = new Subject();
            s.setName(in.subject());
            return subjects.save(s);
        });
        Topic topic = topics.findBySubjectAndName(subject, in.topic()).orElseGet(() -> {
            Topic t = new Topic();
            t.setSubject(subject);
            t.setName(in.topic());
            return topics.save(t);
        });
        Question question = questions.findByExternalId(in.id()).orElseGet(Question::new);
        question.setExternalId(in.id());
        question.setTopic(topic);
        question.setDifficulty(Question.Difficulty.valueOf(in.difficulty().toUpperCase(java.util.Locale.ROOT)));
        question.setImportant(Boolean.TRUE.equals(in.important()));
        question.setText(in.question());
        question.setModelAnswer(in.modelAnswer());
        question.setSource(in.source());
        question.setStyle(in.style() == null ? Question.Style.RECALL
                : Question.Style.valueOf(in.style().toUpperCase(java.util.Locale.ROOT)));
        question.setCode(in.code());
        question.setStatus(Question.Status.valueOf(in.status().toUpperCase(java.util.Locale.ROOT)));

        // Keep existing rows (and their ids) so past attempts still point at them.
        Map<String, KeyPoint> existing = new HashMap<>();
        question.getKeyPoints().forEach(k -> existing.put(k.getCode(), k));
        Map<String, KeyPoint> byCode = new HashMap<>();
        for (int i = 0; i < in.keyPoints().size(); i++) {
            ImportPoint p = in.keyPoints().get(i);
            KeyPoint point = existing.get(p.id());
            if (point == null) {
                point = new KeyPoint();
                point.setQuestion(question);
                point.setCode(p.id());
                question.getKeyPoints().add(point);
            }
            point.setText(p.text());
            point.setPosition(i);
            byCode.put(p.id(), point);
        }
        question.getKeyPoints().removeIf(k -> !byCode.containsKey(k.getCode()));
        questions.save(question);

        Map<Integer, FollowUp> old = new HashMap<>();
        followUps.findByQuestionIdOrderByPosition(question.getId()).forEach(f -> old.put(f.getPosition(), f));
        List<ImportFollowUp> incoming = in.followUps() == null ? List.of() : in.followUps();
        for (int i = 0; i < incoming.size(); i++) {
            ImportFollowUp f = incoming.get(i);
            FollowUp followUp = old.containsKey(i) ? old.remove(i) : new FollowUp();
            followUp.setQuestion(question);
            followUp.setKeyPoint(f.keyPoint() == null ? null : byCode.get(f.keyPoint()));
            followUp.setText(f.question());
            followUp.setAnswer(f.answer());
            followUp.setPosition(i);
            followUps.save(followUp);
        }
        followUps.deleteAll(old.values());
    }
}
