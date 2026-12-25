package app.grindly.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public final class AuthDtos {
    private AuthDtos() {}

    public record Register(
            @NotBlank @Email @Size(max = 254) String email,
            @NotNull @Size(min = 10, max = 72) String password,
            @NotNull @Past LocalDate birthDate,
            @Email @Size(max = 254) String guardianEmail) {}

    public record Login(
            @NotBlank @Size(max = 254) String email, @NotBlank @Size(max = 72) String password) {}

    public record Token(@NotBlank @Size(max = 100) String token) {}

    public record EmailOnly(@NotBlank @Email @Size(max = 254) String email) {}

    public record Reset(@NotBlank @Size(max = 100) String token, @NotNull @Size(min = 10, max = 72) String password) {}

    public record Password(@NotBlank @Size(max = 72) String password) {}

    public record Me(String email, String role, boolean emailVerified, boolean consentPending) {}

    public record Message(String message) {}
}
