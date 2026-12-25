package app.grindly.admin;

import app.grindly.auth.AppUser;
import app.grindly.auth.UserRepository;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * The only way to become admin. Run on the server:
 * ADMIN_EMAIL=... java -jar grindly.jar --app.command=promote-admin --spring.main.web-application-type=none
 */
@Component
@ConditionalOnProperty(name = "app.command", havingValue = "promote-admin")
public class AdminPromoter implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(AdminPromoter.class);

    private final UserRepository users;
    private final TransactionTemplate transaction;
    private final ConfigurableApplicationContext context;
    private final String email;

    AdminPromoter(UserRepository users, TransactionTemplate transaction, ConfigurableApplicationContext context,
            @Value("${ADMIN_EMAIL:}") String email) {
        this.users = users;
        this.transaction = transaction;
        this.context = context;
        this.email = email.trim().toLowerCase(Locale.ROOT);
    }

    @Override
    public void run(ApplicationArguments args) {
        promote();
        context.close();
    }

    void promote() {
        transaction.executeWithoutResult(s -> {
            AppUser user = users.findByEmail(email)
                    .filter(AppUser::isEmailVerified)
                    .orElseThrow(() -> new IllegalStateException("ADMIN_EMAIL must match a verified account"));
            user.setRole(AppUser.Role.ADMIN);
            log.info("Promoted user {} to admin", user.getId());
        });
    }
}
