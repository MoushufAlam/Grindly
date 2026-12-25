package app.grindly.content;

import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/subjects")
@RequiredArgsConstructor
public class ContentController {
    private final ContentService content;

    @GetMapping
    List<ContentService.SubjectDto> subjects() {
        return content.subjects();
    }

    @GetMapping("/{id}/topics")
    List<ContentService.TopicDto> topics(@PathVariable Long id) {
        return content.subjects().stream()
                .filter(s -> s.id().equals(id))
                .findFirst()
                .map(ContentService.SubjectDto::topics)
                .orElseThrow(app.grindly.shared.ApiException::notFound);
    }
}
