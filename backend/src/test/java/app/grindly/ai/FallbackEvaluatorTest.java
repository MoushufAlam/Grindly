package app.grindly.ai;

import static org.assertj.core.api.Assertions.assertThat;

import app.grindly.TestClock;
import java.time.Duration;
import java.util.List;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.client.HttpClientErrorException;

class FallbackEvaluatorTest {
    @Test
    void usesTheNextProviderAndRestsOneThatHitItsLimit() {
        var clock = new TestClock();
        var firstCalls = new AtomicInteger();
        AnswerEvaluator limited = request -> {
            firstCalls.incrementAndGet();
            throw HttpClientErrorException.create(HttpStatus.TOO_MANY_REQUESTS, "limit", new HttpHeaders(),
                    new byte[0], null);
        };
        AnswerEvaluator backup = request -> new AnswerEvaluator.Result(Set.of(1L), "Good.", null, null);
        var chain = new FallbackEvaluator(List.of(new FallbackEvaluator.Named("a", limited),
                new FallbackEvaluator.Named("b", backup)), clock);
        var request = new AnswerEvaluator.Request("q", List.of(), "answer", false,
                AnswerEvaluator.Manner.PLAIN);

        assertThat(chain.evaluate(request).reply()).isEqualTo("Good.");
        chain.evaluate(request);
        assertThat(firstCalls.get()).isEqualTo(1);
        clock.advance(Duration.ofSeconds(61));
        chain.evaluate(request);
        assertThat(firstCalls.get()).isEqualTo(2);
    }
}
