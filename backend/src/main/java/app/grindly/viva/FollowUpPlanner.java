package app.grindly.viva;

import app.grindly.content.FollowUp;
import java.util.List;
import java.util.Set;

/**
 * The viva rule, no AI needed: ask the follow-up of each missed point; if nothing was missed,
 * ask a deeper one. At most two follow-ups per question.
 */
public final class FollowUpPlanner {
    public static final int MAX = 2;

    private FollowUpPlanner() {}

    public static List<FollowUp> plan(List<FollowUp> available, Set<Long> missedPointIds) {
        if (missedPointIds.isEmpty()) {
            return available.stream().filter(f -> f.getKeyPoint() == null).limit(1).toList();
        }
        return available.stream()
                .filter(f -> f.getKeyPoint() != null && missedPointIds.contains(f.getKeyPoint().getId()))
                .limit(MAX)
                .toList();
    }
}
