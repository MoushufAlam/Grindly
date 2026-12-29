package app.grindly.progress;

import app.grindly.admin.ReportRepository;
import app.grindly.auth.AppUser;
import app.grindly.auth.AuthDtos;
import app.grindly.auth.CurrentUser;
import app.grindly.auth.GuardianConsentRepository;
import app.grindly.auth.UserRepository;
import app.grindly.practice.AttemptRepository;
import app.grindly.practice.StudySessionRepository;
import app.grindly.revision.PileService;
import app.grindly.revision.ReviewScheduleRepository;
import app.grindly.shared.ApiException;
import java.util.LinkedHashMap;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The user's own account: view, export and delete. Lives here because it reads every feature's data. */
@Service
@RequiredArgsConstructor
@Transactional
public class AccountService {
    private final UserRepository users;
    private final GuardianConsentRepository consents;
    private final AttemptRepository attempts;
    private final StudySessionRepository sessions;
    private final ReviewScheduleRepository schedules;
    private final PileService pile;
    private final ReportRepository reports;
    private final PasswordEncoder encoder;

    @Transactional(readOnly = true)
    public AuthDtos.Me me(CurrentUser current) {
        AppUser user = users.findById(current.id()).orElseThrow(ApiException::notFound);
        return new AuthDtos.Me(user.getEmail(), user.getRole().name(), user.isEmailVerified(),
                user.getConsentStatus() == AppUser.Consent.PENDING);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> export(CurrentUser current) {
        AppUser user = users.findById(current.id()).orElseThrow(ApiException::notFound);
        Map<String, Object> data = new LinkedHashMap<>();
        Map<String, Object> account = new LinkedHashMap<>();
        account.put("email", user.getEmail());
        account.put("createdAt", user.getCreatedAt());
        account.put("lastActiveAt", user.getLastActiveAt());
        account.put("adultOn", user.getAdultOn());
        consents.findByUserId(user.getId()).ifPresent(c -> {
            account.put("guardianEmail", c.getGuardianEmail());
            account.put("consentApprovedAt", c.getApprovedAt());
        });
        data.put("account", account);
        data.put("sessions", sessions.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(s -> map("title", s.getTitle(), "mode", s.getMode(), "createdAt", s.getCreatedAt()))
                .toList());
        data.put("attempts", attempts.history(user.getId(), Pageable.unpaged()).stream()
                .map(a -> map("question", a.getItem().getQuestion().getExternalId(), "answer", a.getAnswer(),
                        "rating", a.getRating(), "tip", a.getTip(), "createdAt", a.getCreatedAt()))
                .toList());
        data.put("revision", schedules.findByUserId(user.getId()).stream()
                .map(r -> map("questionId", r.getQuestionId(), "dueAt", r.getDueAt()))
                .toList());
        data.put("savedQuestions", pile.savedIds(user.getId()));
        data.put("reports", reports.findByUserId(user.getId()).stream()
                .map(r -> map("questionId", r.getQuestionId(), "reason", r.getReason(), "details", r.getDetails(),
                        "createdAt", r.getCreatedAt()))
                .toList());
        return data;
    }

    /** Removes the account; the database removes everything that belongs to it. */
    public void delete(CurrentUser current, String password) {
        AppUser user = users.findById(current.id()).orElseThrow(ApiException::notFound);
        if (!encoder.matches(password, user.getPasswordHash())) {
            throw ApiException.forbidden("Wrong password");
        }
        users.delete(user);
    }

    private static Map<String, Object> map(Object... pairs) {
        Map<String, Object> result = new LinkedHashMap<>();
        for (int i = 0; i < pairs.length; i += 2) {
            result.put((String) pairs[i], pairs[i + 1]);
        }
        return result;
    }

}
