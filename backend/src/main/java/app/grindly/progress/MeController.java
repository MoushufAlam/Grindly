package app.grindly.progress;

import app.grindly.auth.AuthDtos;
import app.grindly.auth.CurrentUser;
import app.grindly.shared.RateLimiter;
import jakarta.validation.Valid;
import java.time.Duration;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/me")
@RequiredArgsConstructor
public class MeController {
    private final AccountService account;
    private final RateLimiter limiter;

    @GetMapping
    AuthDtos.Me me(@AuthenticationPrincipal CurrentUser user) {
        return account.me(user);
    }

    @GetMapping("/export")
    ResponseEntity<Map<String, Object>> export(@AuthenticationPrincipal CurrentUser user) {
        limiter.check("export:" + user.id(), 10, Duration.ofHours(1));
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=grindly-data.json")
                .body(account.export(user));
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@AuthenticationPrincipal CurrentUser user, @Valid @RequestBody AuthDtos.Password body) {
        limiter.check("delete:" + user.id(), 5, Duration.ofMinutes(15));
        account.delete(user, body.password());
    }
}
