package com.handygrid.apiv1;

import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Frontend health probe: GET /api/v1/health (mirrors the MSW mock). */
@RestController
@RequestMapping("/api/v1")
public class ApiV1HealthController {

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of("status", "ok", "service", "handygrid-backend");
    }
}
