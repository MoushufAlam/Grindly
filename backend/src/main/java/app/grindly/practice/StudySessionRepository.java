package app.grindly.practice;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface StudySessionRepository extends JpaRepository<StudySession, Long> {
    Optional<StudySession> findByIdAndUserId(Long id, Long userId);

    /** Locked while answering, so two requests cannot save or add follow-ups twice. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from StudySession s where s.id = :id and s.userId = :userId")
    Optional<StudySession> lockByIdAndUserId(Long id, Long userId);

    Optional<StudySession> findFirstByUserIdAndCompletedAtIsNullOrderByCreatedAtDesc(Long userId);

    List<StudySession> findByUserIdOrderByCreatedAtDesc(Long userId);
}
