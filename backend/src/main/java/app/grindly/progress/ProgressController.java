package app.grindly.progress;

import app.grindly.auth.CurrentUser;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/progress")
@RequiredArgsConstructor
public class ProgressController {
    private final ProgressService progress;

    @GetMapping
    ProgressService.Overview overview(@AuthenticationPrincipal CurrentUser user) {
        return progress.overview(user);
    }

    @GetMapping("/history")
    ProgressService.History history(@AuthenticationPrincipal CurrentUser user,
            @RequestParam(defaultValue = "0") @Min(0) @Max(10_000) int page) {
        return progress.history(user, page);
    }
}
