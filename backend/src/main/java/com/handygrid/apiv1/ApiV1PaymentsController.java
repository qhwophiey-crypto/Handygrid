package com.handygrid.apiv1;

import com.handygrid.auth.CurrentUserResolver;
import com.handygrid.payment.dto.InitializePaymentRequest;
import com.handygrid.payment.dto.PaymentResponse;
import com.handygrid.payment.entity.Payment;
import com.handygrid.payment.entity.PaymentStatus;
import com.handygrid.payment.repository.PaymentRepository;
import com.handygrid.payment.service.PaymentInitializationService;
import com.handygrid.payment.service.PaymentInitializationService.InitializedPaymentResult;
import com.handygrid.payment.service.PaymentVerificationService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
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
 * Frontend-facing payments API under /api/v1/payments.
 *
 * Delegates all business rules (server-derived booking amount, idempotency,
 * gateway verification, commission recording) to the payment domain services.
 * Responses are raw DTOs (no ApiResponse envelope); errors follow the adapter
 * shape via ApiV1ExceptionHandler.
 *
 * Ownership is always derived from the authenticated JWT; any payment owned by
 * another user returns 404 so payment ids and references cannot be enumerated.
 */
@RestController
@RequestMapping("/api/v1/payments")
public class ApiV1PaymentsController {

    private final PaymentInitializationService initializationService;
    private final PaymentVerificationService verificationService;
    private final PaymentRepository paymentRepository;
    private final CurrentUserResolver currentUserResolver;

    public ApiV1PaymentsController(
            PaymentInitializationService initializationService,
            PaymentVerificationService verificationService,
            PaymentRepository paymentRepository,
            CurrentUserResolver currentUserResolver) {
        this.initializationService = initializationService;
        this.verificationService = verificationService;
        this.paymentRepository = paymentRepository;
        this.currentUserResolver = currentUserResolver;
    }

    @PostMapping("/initialize")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ResponseEntity<PaymentResponse.Initialized> initialize(
            Authentication authentication,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody InitializePaymentRequest request) {

        Integer userId = currentUserResolver.requireUser(authentication).getId();
        InitializedPaymentResult result = initializationService.initialize(
                request.bookingId(), userId, idempotencyKey);

        return ResponseEntity.status(HttpStatus.CREATED).body(new PaymentResponse.Initialized(
                result.paymentId(),
                result.reference(),
                result.authorizationUrl(),
                result.amount().amount().toPlainString(),
                result.amount().currency().getCurrencyCode()));
    }

    @GetMapping("/me")
    @PreAuthorize("hasRole('CUSTOMER')")
    public List<PaymentResponse.View> mine(Authentication authentication) {
        Integer userId = currentUserResolver.requireUser(authentication).getId();
        return paymentRepository
                .findByCustomerIdOrderByCreatedAtDesc(userId, PageRequest.of(0, 100))
                .getContent()
                .stream()
                .map(PaymentResponse::from)
                .toList();
    }

    @GetMapping("/verify/{reference}")
    @PreAuthorize("hasRole('CUSTOMER')")
    public PaymentResponse.View verifyByReference(
            Authentication authentication,
            @PathVariable String reference) {

        Integer userId = currentUserResolver.requireUser(authentication).getId();
        Payment payment = paymentRepository.findByGatewayReference(reference)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found"));

        if (!payment.getCustomerId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found");
        }

        if (isInFlight(payment.getStatus())) {
            payment = verificationService.verify(payment);
        }

        return PaymentResponse.from(payment);
    }

    @GetMapping("/booking/{bookingId}")
    @PreAuthorize("hasRole('CUSTOMER')")
    public PaymentResponse.View latestForBooking(
            Authentication authentication,
            @PathVariable Integer bookingId) {

        Integer userId = currentUserResolver.requireUser(authentication).getId();
        Payment payment = paymentRepository.findFirstByBookingIdOrderByCreatedAtDesc(bookingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found"));

        if (!payment.getCustomerId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found");
        }

        return PaymentResponse.from(payment);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('CUSTOMER')")
    public PaymentResponse.View get(
            Authentication authentication,
            @PathVariable Integer id) {

        Integer userId = currentUserResolver.requireUser(authentication).getId();
        Payment payment = paymentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found"));

        if (!payment.getCustomerId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found");
        }

        if (isInFlight(payment.getStatus())) {
            payment = verificationService.verify(payment);
        }

        return PaymentResponse.from(payment);
    }

    private static boolean isInFlight(PaymentStatus status) {
        return status == PaymentStatus.INITIALIZED || status == PaymentStatus.PENDING;
    }
}
