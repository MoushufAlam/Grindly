package app.grindly.auth;

import app.grindly.shared.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Sends mail through SMTP. In the dev profile with no mail server, prints it to the log instead.
 * Sending is asynchronous so response times do not reveal whether an address has an account.
 */
@Component
@EnableAsync
public class Mailer {
    private static final Logger log = LoggerFactory.getLogger(Mailer.class);

    private final JavaMailSender sender;
    private final AppProperties props;

    Mailer(
            ObjectProvider<JavaMailSender> sender,
            AppProperties props,
            @org.springframework.beans.factory.annotation.Value("${spring.mail.host:}") String host) {
        this.sender = StringUtils.hasText(host) ? sender.getIfAvailable() : null;
        this.props = props;
        if (this.sender == null && !props.dev()) {
            throw new IllegalStateException("MAIL_HOST must be set outside the dev profile");
        }
    }

    @Async
    public void send(String to, String subject, String body) {
        if (sender == null) {
            log.info("DEV MAIL to {}: {}\n{}", to, subject, body);
            return;
        }
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(props.mail().from());
        message.setTo(to);
        message.setSubject(subject);
        message.setText(body);
        try {
            sender.send(message);
        } catch (RuntimeException e) {
            log.error("Could not send mail: {}", e.getClass().getSimpleName());
        }
    }
}
