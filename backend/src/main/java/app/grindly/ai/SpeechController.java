package app.grindly.ai;

import app.grindly.auth.CurrentUser;
import app.grindly.shared.ApiException;
import app.grindly.shared.RateLimiter;
import java.io.IOException;
import java.time.Duration;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequiredArgsConstructor
public class SpeechController {
    private final SpeechService speech;
    private final RateLimiter limiter;

    record Transcript(String text) {}

    @PostMapping("/api/v1/speech")
    Transcript transcribe(@AuthenticationPrincipal CurrentUser user, @RequestPart("audio") MultipartFile audio)
            throws IOException {
        limiter.check("speech:" + user.id(), 60, Duration.ofHours(1));
        String type = audio.getContentType();
        if (audio.isEmpty() || type == null || !(type.startsWith("audio/") || type.startsWith("video/"))) {
            throw ApiException.badRequest("Send an audio recording");
        }
        return new Transcript(speech.transcribe(user, audio.getBytes()));
    }
}
