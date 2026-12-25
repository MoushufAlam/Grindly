package app.grindly.auth;

import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface UserRepository extends JpaRepository<AppUser, Long> {
    Optional<AppUser> findByEmail(String email);

    @Modifying
    @Query("delete from AppUser u where u.emailVerified = false and u.createdAt < :before")
    int deleteUnverified(Instant before);

    @Modifying
    @Query("delete from AppUser u where u.consentStatus = app.grindly.auth.AppUser.Consent.PENDING and u.createdAt < :before")
    int deleteAwaitingConsent(Instant before);

    @Modifying
    @Query("delete from AppUser u where u.role = app.grindly.auth.AppUser.Role.USER and u.lastActiveAt < :before")
    int deleteInactive(Instant before);
}
