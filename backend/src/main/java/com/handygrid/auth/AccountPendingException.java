package com.handygrid.auth;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/**
 * Raised after a correct password is checked for an account that has neither
 * a verified email nor a verified phone number. Extends ResponseStatusException
 * so the legacy /api/auth surface also answers 403; the v1 advice adds the
 * ACCOUNT_PENDING code and the account email used to resume verification.
 */
public class AccountPendingException extends ResponseStatusException {

    public static final String CODE = "ACCOUNT_PENDING";
    public static final String DETAIL = "Verify your email or phone number to sign in.";

    private final String email;

    public AccountPendingException(String email) {
        super(HttpStatus.FORBIDDEN, DETAIL);
        this.email = email;
    }

    public String getEmail() {
        return email;
    }
}
