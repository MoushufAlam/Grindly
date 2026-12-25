package app.grindly.auth;

/** The signed-in user, read fresh from the database on each request. */
public record CurrentUser(Long id, AppUser.Role role, boolean emailVerified, boolean consentPending) {}
