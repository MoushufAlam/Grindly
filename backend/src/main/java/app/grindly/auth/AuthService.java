package app.grindly.auth;

import app.grindly.shared.ApiException;
import app.grindly.shared.AppProperties;
import app.grindly.shared.Tokens;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Locale;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class AuthService {
    private final UserRepository users;
    private final GuardianConsentRepository consents;
    private final PasswordTokenRepository links;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordEncoder encoder;
    private final SessionCookies cookies;
    private final Mailer mailer;
    private final AppProperties props;
    private final Clock clock;
    private final String dummyHash;

    AuthService(UserRepository users, GuardianConsentRepository consents, PasswordTokenRepository links,
            RefreshTokenRepository refreshTokens, PasswordEncoder encoder, SessionCookies cookies, Mailer mailer,
            AppProperties props, Clock clock) {
        this.users = users;
        this.consents = consents;
        this.links = links;
        this.refreshTokens = refreshTokens;
        this.encoder = encoder;
        this.cookies = cookies;
        this.mailer = mailer;
        this.props = props;
        this.clock = clock;
        this.dummyHash = encoder.encode("dummy password for timing");
    }

    /** Answers the same way whether or not the address already has an account. */
    public void register(AuthDtos.Register request) {
        String email = normalise(request.email());
        LocalDate today = LocalDate.now(clock);
        LocalDate adultOn = request.birthDate().plusYears(18);
        boolean minor = adultOn.isAfter(today);
        String guardian = request.guardianEmail() == null ? "" : normalise(request.guardianEmail());
        if (minor) {
            if (!props.minorsEnabled()) {
                throw ApiException.forbidden("Sign-up is only open to people aged 18 or over for now.");
            }
            if (guardian.isBlank() || guardian.equals(email)) {
                throw ApiException.badRequest("Enter a parent's email address, different from yours.");
            }
        }
        // Hash before looking up the account, so both paths take the same time.
        String hash = encoder.encode(checkPasswordBytes(request.password()));
        if (users.findByEmail(email).isPresent()) {
            mailer.send(email, "You already have a Grindly account",
                    "Someone tried to sign up with this address. If it was you, log in or reset your password: "
                            + props.baseUrl() + "/forgot-password");
            return;
        }
        Instant now = clock.instant();
        AppUser user = new AppUser();
        user.setEmail(email);
        user.setPasswordHash(hash);
        user.setCreatedAt(now);
        user.setLastActiveAt(now);
        if (minor) {
            user.setAdultOn(adultOn);
            user.setConsentStatus(AppUser.Consent.PENDING);
        }
        users.save(user);
        sendVerification(user);
        if (minor) {
            String token = Tokens.random();
            GuardianConsent consent = new GuardianConsent();
            consent.setUserId(user.getId());
            consent.setGuardianEmail(guardian);
            consent.setTokenHash(Tokens.sha256(token));
            consent.setExpiresAt(now.plus(Duration.ofDays(props.retention().consentDays())));
            consents.save(consent);
            mailer.send(guardian, "Your child wants to use Grindly",
                    "A child who gave your address wants to use Grindly, a study practice app.\n"
                            + "We keep only their email and password until you decide. Approve or refuse here:\n"
                            + link("/consent", token));
        }
    }

    public void login(AuthDtos.Login request, HttpServletResponse response) {
        AppUser user = users.findByEmail(normalise(request.email())).orElse(null);
        boolean matches = encoder.matches(request.password(), user == null ? dummyHash : user.getPasswordHash());
        if (user == null || !matches) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Wrong email or password");
        }
        user.setLastActiveAt(clock.instant());
        cookies.start(user.getId(), UUID.randomUUID(), response);
    }

    /**
     * Rotates the refresh token. A token that was already used means it may have been copied,
     * so the whole family is signed out. No rollback on failure, or that sign-out would be undone.
     */
    @Transactional(noRollbackFor = ApiException.class)
    public void refresh(HttpServletRequest request, HttpServletResponse response) {
        RefreshToken token = SessionCookies.read(request, SessionCookies.REFRESH)
                .flatMap(t -> refreshTokens.findByTokenHash(Tokens.sha256(t)))
                .orElseThrow(() -> signedOut(response));
        Instant now = clock.instant();
        if (!token.getExpiresAt().isAfter(now)) {
            throw signedOut(response);
        }
        if (refreshTokens.markUsed(token.getId(), now) == 0) {
            refreshTokens.deleteFamily(token.getFamily());
            throw signedOut(response);
        }
        users.findById(token.getUserId()).ifPresent(u -> u.setLastActiveAt(now));
        cookies.start(token.getUserId(), token.getFamily(), response);
    }

    public void logout(HttpServletRequest request, HttpServletResponse response) {
        SessionCookies.read(request, SessionCookies.REFRESH)
                .flatMap(t -> refreshTokens.findByTokenHash(Tokens.sha256(t)))
                .ifPresent(t -> refreshTokens.deleteFamily(t.getFamily()));
        cookies.clear(response);
    }

    public void verifyEmail(String token) {
        AppUser user = consume(token, PasswordToken.Purpose.VERIFY);
        user.setEmailVerified(true);
    }

    public void resendVerification(String email) {
        users.findByEmail(normalise(email)).filter(u -> !u.isEmailVerified()).ifPresent(this::sendVerification);
    }

    public void forgotPassword(String email) {
        users.findByEmail(normalise(email)).ifPresent(user -> {
            String token = newLink(user, PasswordToken.Purpose.RESET, Duration.ofMinutes(30));
            mailer.send(user.getEmail(), "Reset your Grindly password",
                    "This link works once, for 30 minutes:\n" + link("/reset-password", token));
        });
    }

    public void resetPassword(AuthDtos.Reset request) {
        String password = checkPasswordBytes(request.password());
        AppUser user = consume(request.token(), PasswordToken.Purpose.RESET);
        user.setPasswordHash(encoder.encode(password));
        // The link arrived by email, so the address is proven too.
        user.setEmailVerified(true);
        refreshTokens.deleteByUser(user.getId());
    }

    public void approveConsent(String token) {
        GuardianConsent consent = findConsent(token);
        consent.setApprovedAt(clock.instant());
        users.findById(consent.getUserId()).orElseThrow(ApiException::notFound)
                .setConsentStatus(AppUser.Consent.GRANTED);
    }

    public void refuseConsent(String token) {
        users.deleteById(findConsent(token).getUserId());
    }

    private GuardianConsent findConsent(String token) {
        return consents.findByTokenHash(Tokens.sha256(token))
                .filter(c -> c.getApprovedAt() == null && c.getExpiresAt().isAfter(clock.instant()))
                .orElseThrow(() -> ApiException.badRequest("This link has expired or was already used."));
    }

    private AppUser consume(String token, PasswordToken.Purpose purpose) {
        String hash = Tokens.sha256(token);
        if (links.consume(hash, purpose, clock.instant()) == 0) {
            throw ApiException.badRequest("This link has expired or was already used.");
        }
        return users.findById(links.findByTokenHash(hash).getUserId()).orElseThrow(ApiException::notFound);
    }

    private void sendVerification(AppUser user) {
        String token = newLink(user, PasswordToken.Purpose.VERIFY, Duration.ofHours(24));
        mailer.send(user.getEmail(), "Confirm your email",
                "Confirm your email to start practising. If you did not sign up, ignore this.\n" + link("/verify-email", token));
    }

    private String newLink(AppUser user, PasswordToken.Purpose purpose, Duration life) {
        links.deleteFor(user.getId(), purpose);
        String token = Tokens.random();
        PasswordToken row = new PasswordToken();
        row.setUserId(user.getId());
        row.setPurpose(purpose);
        row.setTokenHash(Tokens.sha256(token));
        row.setExpiresAt(clock.instant().plus(life));
        links.save(row);
        return token;
    }

    // The token goes after '#', so it is never sent to a server or written to access logs.
    private String link(String path, String token) {
        return props.baseUrl() + path + "#token=" + token;
    }

    private ApiException signedOut(HttpServletResponse response) {
        cookies.clear(response);
        return new ApiException(HttpStatus.UNAUTHORIZED, "Please log in again");
    }

    private static String normalise(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    /** BCrypt only reads 72 bytes, and non-English characters take more than one. */
    private static String checkPasswordBytes(String password) {
        if (password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72) {
            throw ApiException.badRequest("password is too long");
        }
        return password;
    }
}
