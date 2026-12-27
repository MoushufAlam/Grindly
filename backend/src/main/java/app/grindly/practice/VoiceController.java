package app.grindly.practice;

import app.grindly.ai.VoiceOption;
import app.grindly.ai.VoiceService;
import app.grindly.auth.CurrentUser;
import app.grindly.shared.RateLimiter;
import java.time.Duration;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** Speaks only text the server already holds, so nobody can use it as a free voice generator. */
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class VoiceController {
    private final SessionService sessions;
    private final VoiceService voice;
    private final RateLimiter limiter;

    @GetMapping("/voices")
    List<VoiceOption> voices() {
        return voice.options();
    }

    @GetMapping("/sessions/{id}/items/{itemId}/voice")
    ResponseEntity<byte[]> question(@AuthenticationPrincipal CurrentUser user, @PathVariable Long id,
            @PathVariable Long itemId, @RequestParam(defaultValue = "") String voice) {
        check(user);
        return audio(this.voice.sayAndKeep(sessions.currentQuestion(user, id, itemId), voice));
    }

    @GetMapping("/attempts/{id}/voice")
    ResponseEntity<byte[]> reply(@AuthenticationPrincipal CurrentUser user, @PathVariable Long id,
            @RequestParam(defaultValue = "") String voice) {
        check(user);
        return audio(this.voice.say(sessions.reply(user, id), voice));
    }

    private void check(CurrentUser user) {
        limiter.check("voice:" + user.id(), 150, Duration.ofHours(1));
    }

    private static ResponseEntity<byte[]> audio(byte[] sound) {
        return ResponseEntity.ok().contentType(MediaType.valueOf("audio/mpeg"))
                .cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePrivate()).body(sound);
    }
}
