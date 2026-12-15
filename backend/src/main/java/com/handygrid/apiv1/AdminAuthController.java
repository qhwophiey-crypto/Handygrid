package com.handygrid.apiv1;

import com.handygrid.admin.AdminAuthService;
import com.handygrid.admin.entity.AdminUser;
import jakarta.servlet.http.HttpServletRequest;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Admin-store sign-in under /api/v1/admin/auth. Login is permitAll in
 * SecurityConfig; /me and /logout ride the ADMIN_TOKEN authority matcher on
 * /api/v1/admin/**. Error codes/details follow ApiV1ExceptionHandler's shape.
 */
@RestController
@RequestMapping("/api/v1/admin/auth")
public class AdminAuthController {

    private final AdminAuthService adminAuthService;

    public AdminAuthController(AdminAuthService adminAuthService) {
        this.adminAuthService = adminAuthService;
    }

    public record AdminLoginBody(String email, String password) {
    }

    @PostMapping("/login")
    public Map<String, Object> login(@RequestBody(required = false) AdminLoginBody body) {
        AdminAuthService.AdminLoginResult result = adminAuthService.login(
                body == null ? null : body.email(),
                body == null ? null : body.password());
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("accessToken", result.accessToken());
        out.put("expiresInSeconds", result.expiresInSeconds());
        out.put("admin", AdminAuthService.toAdminBody(result.admin()));
        return out;
    }

    @GetMapping("/me")
    public Map<String, Object> me(Authentication authentication) {
        AdminUser admin = adminAuthService.requireCurrentAdmin(authentication);
        return AdminAuthService.toAdminBody(admin);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest request) {
        adminAuthService.logout(request);
        return ResponseEntity.noContent().build();
    }
}
