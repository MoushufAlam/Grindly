package app.grindly.auth;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "app_user")
@Getter
@Setter
public class AppUser {
    public enum Role { USER, ADMIN }

    public enum Consent { NOT_NEEDED, PENDING, GRANTED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String email;
    private String passwordHash;
    @Enumerated(EnumType.STRING)
    private Role role = Role.USER;
    private boolean emailVerified;
    private LocalDate adultOn;
    @Enumerated(EnumType.STRING)
    private Consent consentStatus = Consent.NOT_NEEDED;
    private Instant createdAt;
    private Instant lastActiveAt;
}
