package app.grindly.revision;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import app.grindly.TestClock;
import java.time.Duration;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

class RevisionServiceTest {
    @Test
    void gapsGrowThroughEveryStepThenTheQuestionLeavesTheSchedule() {
        var stored = new AtomicReference<ReviewSchedule>();
        var repository = mock(ReviewScheduleRepository.class);
        when(repository.findByUserIdAndQuestionId(1L, 2L)).thenAnswer(i -> Optional.ofNullable(stored.get()));
        when(repository.save(any())).thenAnswer(i -> {
            stored.set(i.getArgument(0));
            return i.getArgument(0);
        });
        doAnswer(i -> {
            stored.set(null);
            return null;
        }).when(repository).delete(any());
        var clock = new TestClock();
        var service = new RevisionService(repository, clock);

        service.record(1L, 2L, true);
        assertThat(stored.get()).as("known questions are not scheduled").isNull();

        service.record(1L, 2L, false);
        for (int days : new int[] {1, 3, 7, 14, 30}) {
            assertThat(stored.get().getDueAt()).isEqualTo(clock.instant().plus(Duration.ofDays(days)));
            service.record(1L, 2L, true); // too early: nothing changes
            assertThat(stored.get().getDueAt()).isEqualTo(clock.instant().plus(Duration.ofDays(days)));
            clock.advance(Duration.ofDays(days));
            service.record(1L, 2L, true);
        }
        assertThat(stored.get()).isNull();
    }
}
