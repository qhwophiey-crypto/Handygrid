package com.handygrid.auth;

import java.util.Set;

/**
 * Server-side password policy for registration: length 8 to 64 plus a block
 * on the most common guessed passwords. Mirrors the frontend live checklist
 * (frontend/src/features/auth/passwordRules.js); the server stays the
 * authority on acceptance.
 */
public final class PasswordPolicy {

    public static final int MIN_LENGTH = 8;
    public static final int MAX_LENGTH = 64;
    public static final String LENGTH_MESSAGE = "Use 8 to 64 characters.";
    public static final String COMMON_MESSAGE =
            "Choose a stronger password. Check the list under the field.";

    private static final Set<String> COMMON_PASSWORDS = Set.of(
            "password",
            "password1",
            "password123",
            "12345678",
            "123456789",
            "1234567890",
            "qwerty123",
            "qwertyuiop",
            "letmein123",
            "welcome123",
            "admin1234",
            "iloveyou1",
            "ghana1234",
            "accra2024",
            "handygrid123");

    private PasswordPolicy() {
    }

    /**
     * @param password raw candidate password
     * @return the field error message, or null when the password is acceptable
     */
    public static String errorFor(String password) {
        if (password == null
                || password.length() < MIN_LENGTH
                || password.length() > MAX_LENGTH) {
            return LENGTH_MESSAGE;
        }
        if (COMMON_PASSWORDS.contains(password.toLowerCase())) {
            return COMMON_MESSAGE;
        }
        return null;
    }

    public static boolean isAcceptable(String password) {
        return errorFor(password) == null;
    }
}
