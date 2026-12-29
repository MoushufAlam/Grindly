package app.grindly.revision;

import app.grindly.auth.CurrentUser;
import app.grindly.shared.RateLimiter;
import java.time.Duration;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/revision")
@RequiredArgsConstructor
public class PileController {
    private final PileService pile;
    private final RateLimiter limiter;

    @GetMapping
    PileService.Pile pile(@AuthenticationPrincipal CurrentUser user) {
        return pile.pile(user);
    }

    @DeleteMapping("/{questionId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void remove(@AuthenticationPrincipal CurrentUser user, @PathVariable Long questionId) {
        pile.remove(user, questionId);
    }

    @PutMapping("/{questionId}/saved")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void save(@AuthenticationPrincipal CurrentUser user, @PathVariable Long questionId) {
        limiter.check("save:" + user.id(), 60, Duration.ofMinutes(1));
        pile.save(user, questionId);
    }

    @DeleteMapping("/{questionId}/saved")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void unsave(@AuthenticationPrincipal CurrentUser user, @PathVariable Long questionId) {
        pile.unsave(user, questionId);
    }
}
