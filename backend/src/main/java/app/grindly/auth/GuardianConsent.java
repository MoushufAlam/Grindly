package app.grindly.auth;

import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.Setter;

@Entity
@Getter
@Setter
public class GuardianConsent {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long userId;
    private String guardianEmail;
    private String tokenHash;
    private Instant expiresAt;
    private Instant approvedAt;
}
