package com.handygrid.payment;

import com.handygrid.auth.CurrentUserResolver;
import com.handygrid.common.ApiResponse;
import com.handygrid.payment.dto.InitializePaymentRequest;
import com.handygrid.payment.dto.PaymentResponse;
import com.handygrid.payment.entity.Payment;
import com.handygrid.payment.entity.PaymentStatus;
import com.handygrid.payment.repository.PaymentRepository;
import com.handygrid.payment.service.PaymentInitializationService;
import com.handygrid.payment.service.PaymentInitializationService.InitializedPaymentResult;
import com.handygrid.payment.service.PaymentVerificationService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Customer payment endpoints.
 *
 * <p>The identity always comes from the JWT via {@link CurrentUserResolver}; no endpoint accepts a
 * customer id from the client. Reading a payment that belongs to someone else reports 404, not
 * 403, so the endpoint does not reveal which ids exist.
 */
@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    private final PaymentInitializationService initializationService;
    private final PaymentVerificationService verificationService;
    private final PaymentRepository paymentRepository;
    private final CurrentUserResolver currentUserResolver;

    public PaymentController(
            PaymentInitializationService initializationService,
            PaymentVerificationService verificationService,
            PaymentRepository paymentRepository,
            CurrentUserResolver currentUserResolver) {
        this.initializationService = initializationService;
        this.verificationService = verificationService;
        this.paymentRepository = paymentRepository;
        this.currentUserResolver = currentUserResolver;
    }

    /**
     * Starts a payment for a booking.
     *
     * <p>The body contains only {@code bookingId}. An amount in the body would be ignored, and the
     * DTO has no such field, so it cannot be smuggled in.
     */
    @PostMapping("/initialize")
    public ResponseEntity<ApiResponse<PaymentResponse.Initialized>> initialize(
            Authentication authentication,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody InitializePaymentRequest request) {

        Integer userId = currentUserResolver.requireUser(authentication).getId();
        InitializedPaymentResult result = initializationService.initialize(
                request.bookingId(), userId, idempotencyKey);

        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(
                "Payment initialised",
                new PaymentResponse.Initialized(
                        result.paymentId(),
                        result.reference(),
                        result.authorizationUrl(),
                        result.amount().amount().toPlainString(),
                        result.amount().currency().getCurrencyCode())));
    }

    /**
     * Returns the server's view of a payment, re-verifying with the gateway when it is still in
     * flight. A customer-return callback only triggers this; query parameters are never trusted.
     */
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<PaymentResponse.View>> get(
            Authentication authentication,
            @PathVariable Integer id) {

        Integer userId = currentUserResolver.requireUser(authentication).getId();
        Payment payment = paymentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found"));

        if (!payment.getCustomerId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found");
        }

        if (payment.getStatus() == PaymentStatus.INITIALIZED
                || payment.getStatus() == PaymentStatus.PENDING) {
            payment = verificationService.verify(payment);
        }

        return ResponseEntity.ok(ApiResponse.ok(
                "Payment retrieved successfully", PaymentResponse.from(payment)));
    }
}
