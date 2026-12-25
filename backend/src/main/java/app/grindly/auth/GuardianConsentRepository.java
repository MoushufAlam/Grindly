package app.grindly.auth;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GuardianConsentRepository extends JpaRepository<GuardianConsent, Long> {
    Optional<GuardianConsent> findByTokenHash(String tokenHash);

    Optional<GuardianConsent> findByUserId(Long userId);
}
