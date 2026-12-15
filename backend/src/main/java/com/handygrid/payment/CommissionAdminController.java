package com.handygrid.payment;

import com.handygrid.auth.CurrentUserResolver;
import com.handygrid.common.ApiResponse;
import com.handygrid.payment.commission.CommissionService;
import com.handygrid.payment.entity.CommissionSetting;
import com.handygrid.payment.repository.CommissionSettingRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Admin management of commission rates.
 *
 * <p>Restricted to {@code SUPER_ADMIN} because a rate change alters what every provider earns.
 * {@code /api/admin/**} is already restricted to ADMIN or SUPER_ADMIN in the security config; the
 * method-level annotation narrows this further.
 */
@RestController
@RequestMapping("/api/admin/commission-settings")
@PreAuthorize("hasRole('SUPER_ADMIN')")
public class CommissionAdminController {

    private final CommissionService commissionService;
    private final CommissionSettingRepository settingRepository;
    private final CurrentUserResolver currentUserResolver;

    public CommissionAdminController(
            CommissionService commissionService,
            CommissionSettingRepository settingRepository,
            CurrentUserResolver currentUserResolver) {
        this.commissionService = commissionService;
        this.settingRepository = settingRepository;
        this.currentUserResolver = currentUserResolver;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<CommissionSetting>>> list() {
        return ResponseEntity.ok(ApiResponse.ok(
                "Commission settings retrieved",
                settingRepository.findByActiveTrueOrderByEffectiveFromDesc()));
    }

    /**
     * Creates a rate rule. The rate is data, never a constant in code; this endpoint is the only
     * way a real rate enters the system.
     */
    @PostMapping
    public ResponseEntity<ApiResponse<CommissionSetting>> create(
            Authentication authentication,
            @Valid @RequestBody CreateCommissionSettingRequest request) {

        Integer adminId = currentUserResolver.requireUser(authentication).getId();
        CommissionSetting created = commissionService.createSetting(
                request.name(),
                request.percentageRate(),
                request.effectiveFrom(),
                request.effectiveUntil(),
                adminId);

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Commission setting created", created));
    }

    public record CreateCommissionSettingRequest(
            @NotBlank(message = "name is required")
            String name,

            @NotNull(message = "percentageRate is required")
            @DecimalMin(value = "0.00", message = "percentageRate cannot be negative")
            @DecimalMax(value = "100.00", message = "percentageRate cannot exceed 100")
            BigDecimal percentageRate,

            @NotNull(message = "effectiveFrom is required")
            LocalDateTime effectiveFrom,

            LocalDateTime effectiveUntil) {
    }
}
