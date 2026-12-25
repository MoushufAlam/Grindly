package app.grindly.admin;

import app.grindly.auth.CurrentUser;
import app.grindly.shared.RateLimiter;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class ReportController {
    private final AdminService admin;
    private final RateLimiter limiter;

    record NewReport(@NotNull Long questionId, @NotNull Report.Reason reason, @Size(max = 1000) String details) {}

    @PostMapping("/api/v1/reports")
    @ResponseStatus(HttpStatus.CREATED)
    void report(@AuthenticationPrincipal CurrentUser user, @Valid @RequestBody NewReport body) {
        limiter.check("report:" + user.id(), 20, Duration.ofHours(1));
        admin.report(user, body.questionId(), body.reason(), body.details());
    }
}
