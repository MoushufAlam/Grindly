package app.grindly.practice;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface SessionItemRepository extends JpaRepository<SessionItem, Long> {
    @Query("select i from SessionItem i join fetch i.question q join fetch q.topic t join fetch t.subject "
            + "left join fetch i.followUp where i.session.id = :sessionId order by i.position")
    List<SessionItem> forSession(Long sessionId);
}
