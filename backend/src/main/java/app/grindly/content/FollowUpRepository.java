package app.grindly.content;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FollowUpRepository extends JpaRepository<FollowUp, Long> {
    List<FollowUp> findByQuestionIdOrderByPosition(Long questionId);
}
