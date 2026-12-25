package app.grindly;

import app.grindly.auth.Mailer;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/** One-time commands start the application without a web server. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles("test")
@Import(ApiTest.Config.class)
class CommandModeTest {
    @MockitoBean Mailer mailer;

    @Test
    void startsWithoutAWebServer() {
        // Failing to build the context is the failure.
    }
}
