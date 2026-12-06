package com.handygrid.auth.dto;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Owner: Member 6
 * Purpose: Optional request payload for POST /api/auth/logout.
 */
public class LogoutRequest {

    @Schema(example = "", description = "Optional refresh token to revoke; leave empty to revoke via Bearer token")
    private String refreshToken;

    public LogoutRequest() {
    }

    public LogoutRequest(String refreshToken) {
        this.refreshToken = refreshToken;
    }

    public String getRefreshToken() {
        return refreshToken;
    }

    public void setRefreshToken(String refreshToken) {
        this.refreshToken = refreshToken;
    }
}
