package app.grindly.revision;

import app.grindly.auth.CurrentUser;
import app.grindly.content.ContentService;
import app.grindly.shared.ApiException;
import java.time.Clock;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class PileService {
    private static final int SHOWN = 200;

    private final PileStore store;
    private final ContentService content;
    private final Clock clock;

    /** Holds no answer: the student has yet to try it again. */
    public record Row(Long questionId, String question, String topic, String subject, boolean saved, boolean missed,
            boolean due) {}

    public record Pile(List<Row> items) {}

    @Transactional(readOnly = true)
    public Pile pile(CurrentUser user) {
        user.requireReady();
        return new Pile(store.list(user.id(), content.visibleStatuses(), clock.instant(), SHOWN));
    }

    @Transactional(readOnly = true)
    public List<Long> first(Long userId, int size) {
        return store.list(userId, content.visibleStatuses(), clock.instant(), size).stream()
                .map(Row::questionId).toList();
    }

    @Transactional(readOnly = true)
    public long size(Long userId) {
        return store.count(userId, content.visibleStatuses());
    }

    @Transactional(readOnly = true)
    public Set<Long> savedIds(Long userId) {
        return store.savedIds(userId);
    }

    public void save(CurrentUser user, Long questionId) {
        user.requireReady();
        if (!store.save(user.id(), questionId, content.visibleStatuses(), clock.instant())) {
            throw ApiException.notFound();
        }
    }

    /** Takes the bookmark off. A missed question still comes back on its own. */
    public void unsave(CurrentUser user, Long questionId) {
        user.requireReady();
        store.unsave(user.id(), questionId);
    }

    /** Takes a question off the pile completely, also when it was missed. */
    public void remove(CurrentUser user, Long questionId) {
        unsave(user, questionId);
        store.forgetMiss(user.id(), questionId);
    }
}
