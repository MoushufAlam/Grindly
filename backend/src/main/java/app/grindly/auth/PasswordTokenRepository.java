package app.grindly.auth;

import java.time.Instant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface PasswordTokenRepository extends JpaRepository<PasswordToken, Long> {
    /** Marks a link used in one statement, so two clicks at once cannot both succeed. */
    @Modifying
    @Query("update PasswordToken t set t.usedAt = :now where t.tokenHash = :hash and t.purpose = :purpose "
            + "and t.usedAt is null and t.expiresAt > :now")
    int consume(String hash, PasswordToken.Purpose purpose, Instant now);

    PasswordToken findByTokenHash(String tokenHash);

    @Modifying
    @Query("delete from PasswordToken t where t.userId = :userId and t.purpose = :purpose")
    void deleteFor(Long userId, PasswordToken.Purpose purpose);

    @Modifying
    @Query("delete from PasswordToken t where t.expiresAt < :now")
    int deleteExpired(Instant now);
}
