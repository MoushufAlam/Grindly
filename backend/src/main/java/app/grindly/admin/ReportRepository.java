package app.grindly.admin;

import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReportRepository extends JpaRepository<Report, Long> {
    Page<Report> findByResolvedAtIsNull(Pageable pageable);

    List<Report> findByUserId(Long userId);
}
