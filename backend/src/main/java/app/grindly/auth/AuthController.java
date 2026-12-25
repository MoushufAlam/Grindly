package app.grindly.auth;

import app.grindly.auth.AuthDtos.*;
import app.grindly.shared.RateLimiter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.time.Duration;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {
    private static final Duration WINDOW = Duration.ofMinutes(15);

    private final AuthService auth;
    private final RateLimiter limiter;

    /** Gives the browser its CSRF cookie before the first POST. */
    @GetMapping("/csrf")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void csrf(CsrfToken token) {
        token.getToken();
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.ACCEPTED)
    Message register(@Valid @RequestBody Register body, HttpServletRequest request) {
        limit("register", request.getRemoteAddr(), 10);
        auth.register(body);
        return new Message("Check your email to confirm your account.");
    }

    @PostMapping("/login")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void login(@Valid @RequestBody Login body, HttpServletRequest request, HttpServletResponse response) {
        limit("login-ip", request.getRemoteAddr(), 30);
        limit("login-email", body.email().trim().toLowerCase(Locale.ROOT), 8);
        auth.login(body, response);
    }

    @PostMapping("/refresh")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void refresh(HttpServletRequest request, HttpServletResponse response) {
        auth.refresh(request, response);
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(HttpServletRequest request, HttpServletResponse response) {
        auth.logout(request, response);
    }

    @PostMapping("/verify-email")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void verify(@Valid @RequestBody Token body) {
        auth.verifyEmail(body.token());
    }

    @PostMapping("/resend-verification")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void resend(@Valid @RequestBody EmailOnly body, HttpServletRequest request) {
        limit("mail-ip", request.getRemoteAddr(), 10);
        limit("mail-to", body.email().trim().toLowerCase(Locale.ROOT), 3);
        auth.resendVerification(body.email());
    }

    @PostMapping("/forgot-password")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void forgot(@Valid @RequestBody EmailOnly body, HttpServletRequest request) {
        limit("mail-ip", request.getRemoteAddr(), 10);
        limit("mail-to", body.email().trim().toLowerCase(Locale.ROOT), 3);
        auth.forgotPassword(body.email());
    }

    @PostMapping("/reset-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void reset(@Valid @RequestBody Reset body) {
        auth.resetPassword(body);
    }

    @PostMapping("/consent/approve")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void approve(@Valid @RequestBody Token body) {
        auth.approveConsent(body.token());
    }

    @PostMapping("/consent/refuse")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void refuse(@Valid @RequestBody Token body) {
        auth.refuseConsent(body.token());
    }

    private void limit(String action, String who, int max) {
        limiter.check(action + ":" + who, max, WINDOW);
    }
}
