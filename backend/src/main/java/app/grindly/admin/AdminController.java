package app.grindly.admin;

import app.grindly.auth.CurrentUser;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** Access is limited to ADMIN in SecurityConfig. */
@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
public class AdminController {
    private final AdminService admin;

    record Hidden(@NotNull Boolean hidden) {}

    record Imported(int questions) {}

    @GetMapping("/questions")
    AdminService.Page<AdminService.QuestionRow> questions(
            @RequestParam(defaultValue = "0") @Min(0) @Max(10_000) int page) {
        return admin.questions(page);
    }

    @PatchMapping("/questions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void hide(@AuthenticationPrincipal CurrentUser user, @PathVariable Long id,
            @jakarta.validation.Valid @RequestBody Hidden body) {
        admin.setHidden(user, id, body.hidden());
    }

    @GetMapping("/reports")
    AdminService.Page<AdminService.ReportRow> reports(
            @RequestParam(defaultValue = "0") @Min(0) @Max(10_000) int page) {
        return admin.openReports(page);
    }

    @PostMapping("/reports/{id}/resolve")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void resolve(@PathVariable Long id) {
        admin.resolve(id);
    }

    @PostMapping("/import")
    Imported reimport() {
        return new Imported(admin.reimport());
    }
}
