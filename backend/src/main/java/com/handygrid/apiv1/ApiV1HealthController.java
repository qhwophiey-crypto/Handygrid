package com.handygrid.apiv1;

import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Frontend health probe: GET /api/v1/health (mirrors the MSW mock), plus
 *  OTP-delivery diagnostics so "my code never arrived" is debuggable from
 *  the outside (no credentials are exposed, only booleans). */
@RestController
@RequestMapping("/api/v1")
public class ApiV1HealthController {

    private final EmailOtpService emailOtpService;

    public ApiV1HealthController(EmailOtpService emailOtpService) {
        this.emailOtpService = emailOtpService;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("status", "ok");
        out.put("service", "handygrid-backend");
        out.put("mailConfigured", emailOtpService.isMailConfigured() || emailOtpService.isBrevoConfigured());
        out.put("smsConfigured", emailOtpService.isSmsConfigured());
        out.put("otpLogCodes", emailOtpService.isLogCodes());
        return out;
    }
}
