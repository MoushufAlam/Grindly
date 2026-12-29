package app.grindly.practice;

import app.grindly.ai.AnswerEvaluator;
import app.grindly.ai.EvaluationService;
import app.grindly.auth.CurrentUser;
import app.grindly.content.ContentService;
import app.grindly.content.FollowUpRepository;
import app.grindly.content.KeyPoint;
import app.grindly.content.Question;
import app.grindly.content.QuestionRepository;
import app.grindly.content.Subject;
import app.grindly.content.SubjectRepository;
import app.grindly.content.TopicRepository;
import app.grindly.practice.PracticeDtos.*;
import app.grindly.revision.PileService;
import app.grindly.revision.RevisionService;
import app.grindly.shared.ApiException;
import app.grindly.viva.FollowUpPlanner;
import java.time.Clock;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class SessionService {
    private static final Map<StudySession.Mode, Integer> DEFAULT_SIZE = Map.of(
            StudySession.Mode.PRACTICE, 5,
            StudySession.Mode.VIVA, 5,
            StudySession.Mode.CRAM, 10,
            StudySession.Mode.REVISION, 10);

    private static final int QUICK_SIZE = 2;
    private static final Set<Integer> MINUTES = Set.of(5, 10, 20);
    private static final int DEFAULT_LEVEL = 2;

    private final StudySessionRepository sessions;
    private final SessionItemRepository items;
    private final AttemptRepository attempts;
    private final QuestionRepository questions;
    private final SubjectRepository subjects;
    private final TopicRepository topics;
    private final FollowUpRepository followUps;
    private final ContentService content;
    private final PileService pile;
    private final TimedViva timed;
    private final RevisionService revision;
    private final EvaluationService evaluation;
    private final Clock clock;

    public SessionCreated create(CurrentUser user, NewSession request) {
        user.requireReady();
        if (request.minutes() != null) {
            return createTimed(user, request);
        }
        int size = request.size() != null ? request.size() : DEFAULT_SIZE.get(request.mode());
        boolean quick = request.mode() == StudySession.Mode.CRAM && size <= QUICK_SIZE;
        Long subjectId = request.subjectId();
        Long topicId = request.topicId();
        String title;
        List<Long> picked;
        switch (request.mode()) {
            case REVISION -> {
                picked = pile.first(user.id(), size);
                title = "Revision";
            }
            case CRAM -> {
                Subject subject = subject(subjectId);
                picked = pick(user, subject.getId(), null, null, true, size);
                title = (quick ? "Quick try: " : "Viva: ") + subject.getName();
            }
            default -> {
                if (topicId != null) {
                    title = topics.findById(topicId).orElseThrow(ApiException::notFound).getName();
                    subjectId = null;
                } else {
                    title = subject(subjectId).getName();
                }
                if (request.mode() == StudySession.Mode.VIVA) {
                    title = "Viva: " + title;
                }
                picked = pick(user, subjectId, topicId, request.difficulty(), false, size);
            }
        }
        if (picked.isEmpty()) {
            throw ApiException.notFound();
        }
        StudySession session = new StudySession();
        session.setUserId(user.id());
        session.setMode(request.mode());
        session.setTitle(title);
        session.setQuick(quick);
        session.setCreatedAt(clock.instant());
        sessions.save(session);
        for (int i = 0; i < picked.size(); i++) {
            SessionItem item = new SessionItem();
            item.setSession(session);
            item.setQuestion(questions.getReferenceById(picked.get(i)));
            item.setPosition(i * SessionItem.STEP);
            items.save(item);
        }
        return new SessionCreated(session.getId());
    }

    /** The questions of a timed viva are picked one by one, as it goes. */
    private SessionCreated createTimed(CurrentUser user, NewSession request) {
        if (request.mode() != StudySession.Mode.VIVA || !MINUTES.contains(request.minutes())) {
            throw ApiException.badRequest("Choose a viva of 5, 10 or 20 minutes");
        }
        int level = request.level() != null ? request.level() : DEFAULT_LEVEL;
        StudySession session = new StudySession();
        session.setUserId(user.id());
        session.setMode(request.mode());
        session.setStartLevel(level);
        session.setLevel(level);
        session.setMinutes(request.minutes());
        session.setCreatedAt(clock.instant());
        if (Boolean.TRUE.equals(request.pile())) {
            session.setPile(true);
            session.setTitle("Viva: Revision");
        } else if (request.topicId() != null) {
            session.setTopicId(request.topicId());
            session.setTitle("Viva: " + topics.findById(request.topicId()).orElseThrow(ApiException::notFound).getName());
        } else {
            Subject subject = subject(request.subjectId());
            session.setSubjectId(subject.getId());
            session.setTitle("Viva: " + subject.getName());
        }
        sessions.save(session);
        if (!timed.addQuestion(session)) {
            throw ApiException.notFound();
        }
        return new SessionCreated(session.getId());
    }

    /** The student is in the call. Time spent away from it is not counted. */
    public NextDto join(CurrentUser user, Long sessionId) {
        user.requireReady();
        StudySession session = sessions.lockByIdAndUserId(sessionId, user.id()).orElseThrow(ApiException::notFound);
        if (session.isTimed()) {
            timed.join(session);
        }
        return next(user, sessionId);
    }

    /** The first item not yet answered and rated. An unrated answer comes back with its feedback. */
    @Transactional(readOnly = true)
    public NextDto next(CurrentUser user, Long sessionId) {
        user.requireReady();
        StudySession session = sessions.findByIdAndUserId(sessionId, user.id()).orElseThrow(ApiException::notFound);
        List<SessionItem> all = items.forSession(sessionId);
        Map<Long, Attempt> byItem = byItem(sessionId);
        int answered = (int) all.stream().filter(i -> isRated(byItem.get(i.getId()))).count();
        Optional<SessionItem> open = all.stream().filter(i -> !isRated(byItem.get(i.getId()))).findFirst();
        return new NextDto(session.getId(), session.getMode().name(), session.getTitle(), open.isEmpty(),
                answered, all.size(),
                session.getLevel(), session.getMinutes(), session.isTimed() ? TimedViva.secondsLeft(session) : null,
                open.map(i -> toItem(i, pile.savedIds(user.id()).contains(i.getQuestion().getId()))).orElse(null),
                open.map(i -> byItem.get(i.getId())).map(a -> toFeedback(a, a.getItem())).orElse(null));
    }

    public FeedbackDto answer(CurrentUser user, Long sessionId, Answer request) {
        user.requireReady();
        StudySession session = sessions.lockByIdAndUserId(sessionId, user.id())
                .orElseThrow(ApiException::notFound);
        List<SessionItem> all = items.forSession(sessionId);
        Map<Long, Attempt> byItem = byItem(sessionId);
        // A retry after a lost response gets the answer that was already saved.
        Attempt saved = byItem.get(request.itemId());
        if (saved != null) {
            return toFeedback(saved, saved.getItem());
        }
        SessionItem item = all.stream().filter(i -> !isRated(byItem.get(i.getId()))).findFirst()
                .orElseThrow(() -> ApiException.conflict("This session is finished"));
        if (!item.getId().equals(request.itemId())) {
            throw ApiException.conflict("That is not the current question. Please reload.");
        }
        Question question = item.getQuestion();
        Attempt attempt = new Attempt();
        attempt.setItem(item);
        attempt.setUserId(user.id());
        attempt.setQuestionId(question.getId());
        attempt.setAnswer(request.answer().strip());
        attempt.setEvaluator("self");
        attempt.setCreatedAt(clock.instant());
        boolean viva = session.isViva();
        boolean mayAsk = viva && !item.isFollowUp() && mayAsk(session, all);
        AnswerEvaluator.Manner manner = AnswerEvaluator.Manner.PLAIN;
        if (session.isTimed()) {
            timed.countTime(session);
            mayAsk = TimedViva.mayAsk(item);
            manner = TimedViva.manner(session);
        }
        Optional<AnswerEvaluator.Result> marked = Optional.empty();
        var keyPoints = question.getKeyPoints();
        if (!item.isFollowUp()) {
            marked = evaluation.evaluate(user.id(), new AnswerEvaluator.Request(question.withCode(question.getText()),
                    keyPoints.stream().map(k -> new AnswerEvaluator.Point(k.getId(), k.getText())).toList(),
                    attempt.getAnswer(), mayAsk, manner));
        } else if (viva) {
            // A follow-up has one expected answer, so it is marked as a single point.
            marked = evaluation.evaluate(user.id(), new AnswerEvaluator.Request(question.withCode(item.text()),
                    List.of(new AnswerEvaluator.Point(1, item.expectedAnswer())), attempt.getAnswer(),
                    mayAsk, manner));
        }
        marked.ifPresent(result -> {
            attempt.setEvaluator("ai");
            attempt.setReply(result.reply());
            attempt.setTip(result.tip());
            if (!item.isFollowUp()) {
                keyPoints.forEach(k -> attempt.getPoints()
                        .add(new Attempt.Point(k.getId(), result.coveredIds().contains(k.getId()))));
            }
        });
        attempts.save(attempt);
        // In a viva the conversation flows on: the marking counts as the rating. Java decides it, not the model.
        if (viva && marked.isPresent()) {
            Set<Long> covered = marked.get().coveredIds();
            int total = !item.isFollowUp() ? keyPoints.size() : 1;
            Attempt.Rating rating = verdict(covered.size(), total);
            apply(session, attempt, rating, item.isFollowUp() ? Set.of() : covered, marked.get().ask());
        }
        return toFeedback(attempt, item);
    }

    /** Two thirds of the points is knowing it: nobody says every point aloud. The missed ones are still shown. */
    static Attempt.Rating verdict(int covered, int total) {
        return covered == 0 ? Attempt.Rating.DIDNT
                : covered * 3 >= total * 2 ? Attempt.Rating.KNEW : Attempt.Rating.PARTLY;
    }

    /** The student's own verdict. It drives spaced revision and, in a viva, the follow-ups. */
    public void rate(CurrentUser user, Long attemptId, SelfRating request) {
        user.requireReady();
        // Lock the session before reading the attempt, so a second click sees the first one's rating.
        StudySession session = attempts.sessionIdOf(attemptId, user.id())
                .flatMap(id -> sessions.lockByIdAndUserId(id, user.id()))
                .orElseThrow(ApiException::notFound);
        Attempt attempt = attempts.findByIdAndUserId(attemptId, user.id()).orElseThrow(ApiException::notFound);
        SessionItem item = attempt.getItem();
        if (attempt.getRating() != null) {
            return;
        }
        if (session.isTimed()) {
            timed.countTime(session);
        }
        Set<Long> covered = request.coveredPointIds();
        if (!item.isFollowUp() && covered == null) {
            covered = attempt.getPoints().isEmpty() && request.rating() == Attempt.Rating.KNEW
                    ? item.getQuestion().getKeyPoints().stream().map(KeyPoint::getId).collect(Collectors.toSet())
                    : attempt.getPoints().stream().filter(Attempt.Point::covered)
                            .map(Attempt.Point::keyPointId).collect(Collectors.toSet());
        }
        apply(session, attempt, request.rating(), covered, null);
    }

    /** Records the verdict: key points, revision, viva follow-ups and whether the session is over. */
    private void apply(StudySession session, Attempt attempt, Attempt.Rating rating, Set<Long> covered,
            AnswerEvaluator.Ask ask) {
        SessionItem item = attempt.getItem();
        attempt.setRating(rating);
        Set<Long> missed = Set.of();
        if (!item.isFollowUp()) {
            List<KeyPoint> keyPoints = item.getQuestion().getKeyPoints();
            Set<Long> known = keyPoints.stream().map(KeyPoint::getId).collect(Collectors.toSet());
            if (!known.containsAll(covered)) {
                throw ApiException.badRequest("Unknown key point");
            }
            attempt.getPoints().clear();
            for (KeyPoint k : keyPoints) {
                attempt.getPoints().add(new Attempt.Point(k.getId(), covered.contains(k.getId())));
            }
            revision.record(attempt.getUserId(), attempt.getQuestionId(), rating == Attempt.Rating.KNEW);
            missed = known.stream().filter(id -> !covered.contains(id)).collect(Collectors.toSet());
            if (session.isViva() && !session.isTimed()) {
                addFollowUps(item, missed, ask);
            }
        }
        attempts.flush();
        if (session.isTimed()) {
            if (!timed.advance(item, rating, missed, ask)) {
                session.setCompletedAt(clock.instant());
            }
            return;
        }
        items.flush();
        Map<Long, Attempt> byItem = byItem(session.getId());
        if (items.forSession(session.getId()).stream().allMatch(i -> isRated(byItem.get(i.getId())))) {
            session.setCompletedAt(clock.instant());
        }
    }

    @Transactional(readOnly = true)
    public SummaryDto summary(CurrentUser user, Long sessionId) {
        user.requireReady();
        StudySession session = sessions.findByIdAndUserId(sessionId, user.id()).orElseThrow(ApiException::notFound);
        Map<Long, Attempt> byItem = byItem(sessionId);
        int[] counts = new int[Attempt.Rating.values().length];
        List<SummaryRow> rows = new ArrayList<>();
        Set<Long> saved = pile.savedIds(user.id());
        for (SessionItem item : items.forSession(sessionId)) {
            Attempt attempt = byItem.get(item.getId());
            if (!isRated(attempt)) {
                continue;
            }
            counts[attempt.getRating().ordinal()]++;
            Set<Long> missed = attempt.getPoints().stream().filter(p -> !p.covered())
                    .map(Attempt.Point::keyPointId).collect(Collectors.toSet());
            rows.add(new SummaryRow(item.getQuestion().getId(), item.text(), item.isFollowUp(),
                    item.getAskedText() != null, saved.contains(item.getQuestion().getId()),
                    attempt.getRating(),
                    item.getQuestion().getKeyPoints().stream().filter(k -> missed.contains(k.getId()))
                            .map(KeyPoint::getText).toList(),
                    attempt.getPoints().size(), attempt.getAnswer(), item.expectedAnswer(),
                    item.getQuestion().getCode()));
        }
        return new SummaryDto(session.getMode().name(), session.getTitle(), counts[0], counts[1], counts[2],
                session.getStartLevel(), session.getLevel(), rows);
    }

    /** Text of the question being asked now, for reading aloud. Later questions are not given away. */
    @Transactional(readOnly = true)
    public String currentQuestion(CurrentUser user, Long sessionId, Long itemId) {
        NextDto next = next(user, sessionId);
        if (next.item() == null || !next.item().itemId().equals(itemId)) {
            throw ApiException.notFound();
        }
        return next.item().question();
    }

    /** The examiner's reply to an answer, for reading aloud. */
    @Transactional(readOnly = true)
    public String reply(CurrentUser user, Long attemptId) {
        user.requireReady();
        return attempts.findByIdAndUserId(attemptId, user.id()).map(Attempt::getReply)
                .orElseThrow(ApiException::notFound);
    }

    /** A quick try has room for one follow-up in all, so it stays quick. */
    private static boolean mayAsk(StudySession session, List<SessionItem> all) {
        return !session.isQuick() || all.stream().noneMatch(SessionItem::isFollowUp);
    }

    /** First the one made from the student's own words, then the written ones, two at most. */
    private void addFollowUps(SessionItem parent, Set<Long> missed, AnswerEvaluator.Ask ask) {
        int position = parent.getPosition();
        int room = FollowUpPlanner.MAX;
        if (ask != null) {
            SessionItem item = parent.followUpAt(++position);
            item.setAskedText(ask.question());
            item.setAskedAnswer(ask.answer());
            items.save(item);
            room--;
        }
        if (parent.getSession().isQuick()) {
            return;
        }
        var planned = FollowUpPlanner.plan(
                followUps.findByQuestionIdOrderByPosition(parent.getQuestion().getId()), missed);
        for (var followUp : planned.stream().limit(room).toList()) {
            SessionItem item = parent.followUpAt(++position);
            item.setFollowUp(followUp);
            items.save(item);
        }
    }

    private List<Long> pick(CurrentUser user, Long subjectId, Long topicId, Question.Difficulty difficulty,
            boolean importantOnly, int size) {
        return questions.pick(user.id(), content.visibleStatuses().stream().map(Enum::name).toList(),
                subjectId, topicId, difficulty == null ? null : difficulty.name(), importantOnly, size);
    }

    private Subject subject(Long id) {
        if (id == null) {
            throw ApiException.badRequest("Choose a subject or topic");
        }
        return subjects.findById(id).orElseThrow(ApiException::notFound);
    }

    private Map<Long, Attempt> byItem(Long sessionId) {
        return attempts.forSession(sessionId).stream()
                .collect(Collectors.toMap(a -> a.getItem().getId(), Function.identity()));
    }

    private static boolean isRated(Attempt attempt) {
        return attempt != null && attempt.getRating() != null;
    }

    private static ItemDto toItem(SessionItem item, boolean saved) {
        Question q = item.getQuestion();
        return new ItemDto(item.getId(), q.getId(), q.getTopic().getName(), q.getDifficulty().name(),
                item.text(), item.isFollowUp(), saved, q.getCode());
    }

    private static FeedbackDto toFeedback(Attempt attempt, SessionItem item) {
        Map<Long, Boolean> marks = attempt.getPoints().stream()
                .collect(Collectors.toMap(Attempt.Point::keyPointId, Attempt.Point::covered));
        List<PointDto> points = item.isFollowUp() ? List.of() : item.getQuestion().getKeyPoints().stream()
                .sorted(Comparator.comparingInt(KeyPoint::getPosition))
                .map(k -> new PointDto(k.getId(), k.getText(), marks.get(k.getId())))
                .toList();
        boolean ai = "ai".equals(attempt.getEvaluator());
        Integer score = ai && !points.isEmpty()
                ? (int) Math.round(100.0 * marks.values().stream().filter(Boolean::booleanValue).count() / points.size())
                : null;
        return new FeedbackDto(attempt.getId(), attempt.getAnswer(),
                item.expectedAnswer(),
                points, attempt.getReply(), attempt.getTip(), ai, score, attempt.getRating());
    }
}
