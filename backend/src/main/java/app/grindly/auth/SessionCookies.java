package app.grindly.auth;

import app.grindly.shared.AppProperties;
import app.grindly.shared.Tokens;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.Optional;
import java.util.UUID;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.stereotype.Component;

import com.nimbusds.jose.jwk.source.ImmutableSecret;

/** Creates and reads the access (JWT) and refresh (random) cookies. */
@Component
public class SessionCookies {
    static final String ACCESS = "access";
    static final String REFRESH = "refresh";
    static final Duration ACCESS_LIFE = Duration.ofMinutes(15);
    static final Duration REFRESH_LIFE = Duration.ofDays(30);

    private final AppProperties props;
    private final Clock clock;
    private final RefreshTokenRepository refreshTokens;
    private final NimbusJwtEncoder encoder;
    private final NimbusJwtDecoder decoder;

    SessionCookies(AppProperties props, Clock clock, RefreshTokenRepository refreshTokens) {
        this.props = props;
        this.clock = clock;
        this.refreshTokens = refreshTokens;
        String secret = props.jwtSecret();
        if (secret == null || secret.isBlank()) {
            if (!props.dev()) {
                throw new IllegalStateException("JWT_SECRET must be set");
            }
            secret = Tokens.random();
        }
        if (secret.length() < 32) {
            throw new IllegalStateException("JWT_SECRET must be at least 32 characters");
        }
        var key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        this.encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
        this.decoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
        var timestamps = new JwtTimestampValidator(Duration.ZERO);
        timestamps.setClock(clock);
        this.decoder.setJwtValidator(timestamps);
    }

    /** Must be called inside a transaction: it stores the hash of the new refresh token. */
    void start(Long userId, UUID family, HttpServletResponse response) {
        Instant now = clock.instant();
        var claims = JwtClaimsSet.builder()
                .subject(userId.toString())
                .issuedAt(now)
                .expiresAt(now.plus(ACCESS_LIFE))
                .build();
        String access = encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();

        String refresh = Tokens.random();
        RefreshToken row = new RefreshToken();
        row.setUserId(userId);
        row.setFamily(family);
        row.setTokenHash(Tokens.sha256(refresh));
        row.setExpiresAt(now.plus(REFRESH_LIFE));
        refreshTokens.save(row);

        add(response, ACCESS, access, "/api", ACCESS_LIFE);
        add(response, REFRESH, refresh, "/api/v1/auth", REFRESH_LIFE);
    }

    void clear(HttpServletResponse response) {
        add(response, ACCESS, "", "/api", Duration.ZERO);
        add(response, REFRESH, "", "/api/v1/auth", Duration.ZERO);
    }

    static Optional<String> read(HttpServletRequest request, String name) {
        if (request.getCookies() == null) {
            return Optional.empty();
        }
        return Arrays.stream(request.getCookies())
                .filter(c -> c.getName().equals(name))
                .map(c -> c.getValue())
                .filter(v -> !v.isBlank())
                .findFirst();
    }

    /** User id from a valid, unexpired access token. */
    Optional<Long> userId(String accessToken) {
        try {
            return Optional.of(Long.valueOf(decoder.decode(accessToken).getSubject()));
        } catch (JwtException | NumberFormatException e) {
            return Optional.empty();
        }
    }

    private void add(HttpServletResponse response, String name, String value, String path, Duration life) {
        response.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from(name, value)
                .httpOnly(true)
                .secure(props.cookieSecure())
                .sameSite("Lax")
                .path(path)
                .maxAge(life)
                .build()
                .toString());
    }
}
