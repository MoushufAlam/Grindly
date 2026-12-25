package app.grindly.auth;

import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.Setter;

/** Single-use emailed link, for email verification and password reset. */
@Entity
@Getter
@Setter
public class PasswordToken {
    public enum Purpose { VERIFY, RESET }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long userId;
    @Enumerated(EnumType.STRING)
    private Purpose purpose;
    private String tokenHash;
    private Instant expiresAt;
    private Instant usedAt;
}
