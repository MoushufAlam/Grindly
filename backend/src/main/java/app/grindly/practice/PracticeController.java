package app.grindly.practice;

import app.grindly.auth.CurrentUser;
import app.grindly.practice.PracticeDtos.*;
import app.grindly.shared.RateLimiter;
import jakarta.validation.Valid;
import java.time.Duration;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class PracticeController {
    private final SessionService sessions;
    private final RateLimiter limiter;

    @PostMapping("/sessions")
    @ResponseStatus(HttpStatus.CREATED)
    SessionCreated create(@AuthenticationPrincipal CurrentUser user, @Valid @RequestBody NewSession body) {
        limiter.check("session:" + user.id(), 100, Duration.ofHours(1));
        return sessions.create(user, body);
    }

    /** Joins the call, which starts the clock of a timed viva. */
    @PostMapping("/sessions/{id}/join")
    NextDto join(@AuthenticationPrincipal CurrentUser user, @PathVariable Long id) {
        return sessions.join(user, id);
    }

    @GetMapping("/sessions/{id}/next")
    NextDto next(@AuthenticationPrincipal CurrentUser user, @PathVariable Long id) {
        return sessions.next(user, id);
    }

    @PostMapping("/sessions/{id}/attempts")
    FeedbackDto answer(@AuthenticationPrincipal CurrentUser user, @PathVariable Long id,
            @Valid @RequestBody Answer body) {
        limiter.check("answer:" + user.id(), 30, Duration.ofMinutes(1));
        return sessions.answer(user, id, body);
    }

    @PatchMapping("/attempts/{id}/self-rating")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void rate(@AuthenticationPrincipal CurrentUser user, @PathVariable Long id, @Valid @RequestBody SelfRating body) {
        sessions.rate(user, id, body);
    }

    @GetMapping("/sessions/{id}/summary")
    SummaryDto summary(@AuthenticationPrincipal CurrentUser user, @PathVariable Long id) {
        return sessions.summary(user, id);
    }
}
