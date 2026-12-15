package com.handygrid.payment;

import com.handygrid.auth.CurrentUserResolver;
import com.handygrid.common.ApiResponse;
import com.handygrid.payment.entity.Refund;
import com.handygrid.payment.refund.RefundService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Admin refund actions.
 *
 * <p>A refund is an administrator decision, not something a customer triggers directly; the amount
 * is capped against what remains refundable by {@link RefundService}, so this controller only has
 * to validate shape and pass the reason through for the record.
 */
@RestController
@RequestMapping("/api/admin/refunds")
@PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')")
public class RefundAdminController {

    private final RefundService refundService;
    private final com.handygrid.payment.repository.RefundRepository refundRepository;
    private final CurrentUserResolver currentUserResolver;

    public RefundAdminController(
            RefundService refundService,
            com.handygrid.payment.repository.RefundRepository refundRepository,
            CurrentUserResolver currentUserResolver) {
        this.refundService = refundService;
        this.refundRepository = refundRepository;
        this.currentUserResolver = currentUserResolver;
    }

    @GetMapping("/payment/{paymentId}")
    public ResponseEntity<ApiResponse<List<Refund>>> forPayment(@PathVariable Integer paymentId) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Refunds retrieved",
                refundRepository.findByPaymentIdOrderByCreatedAtDesc(paymentId)));
    }

    /**
     * Requests a refund for a payment.
     *
     * <p>The amount may be omitted, in which case everything still refundable is refunded.
     */
    @PostMapping("/payment/{paymentId}")
    public ResponseEntity<ApiResponse<Refund>> request(
            Authentication authentication,
            @PathVariable Integer paymentId,
            @Valid @RequestBody CreateRefundRequest request) {

        Integer adminId = currentUserResolver.requireUser(authentication).getId();
        Refund refund = refundService.request(
                paymentId, request.amount(), request.reason(), adminId);

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Refund requested", refund));
    }

    public record CreateRefundRequest(
            @DecimalMin(value = "0.01", message = "amount must be positive")
            BigDecimal amount,

            @NotBlank(message = "a reason is required")
            @Size(min = 5, max = 200, message = "reason must be 5 to 200 characters")
            String reason) {
    }
}
