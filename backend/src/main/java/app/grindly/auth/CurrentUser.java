package app.grindly.auth;

import app.grindly.shared.ApiException;

/** The signed-in user, read fresh from the database on each request. */
public record CurrentUser(Long id, AppUser.Role role, boolean emailVerified, boolean consentPending) {

    /** Practising needs a confirmed email, and parent approval for under-18s. */
    public void requireReady() {
        if (!emailVerified) {
            throw ApiException.forbidden("Confirm your email first");
        }
        if (consentPending) {
            throw ApiException.forbidden("Waiting for your parent to approve");
        }
    }
}
