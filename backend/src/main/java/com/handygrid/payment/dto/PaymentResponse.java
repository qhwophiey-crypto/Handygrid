package com.handygrid.payment.dto;

import com.handygrid.payment.entity.Payment;
import java.time.LocalDateTime;

/**
 * Owner: Member 8 & Member 10
 * Purpose: Payment responses.
 *
 * <p>Money is always a string with two decimals plus a currency code, never a JSON float. The
 * entities themselves never leave the service layer.
 */
public final class PaymentResponse {

    private PaymentResponse() {
    }

    /** What the browser needs after initialising: where to go, and what to look up later. */
    public record Initialized(
            Integer paymentId,
            String reference,
            String authorizationUrl,
            String amount,
            String currency) {
    }

    /** The server's view of a payment. */
    public record View(
            Integer id,
            Integer bookingId,
            String status,
            String amount,
            String currency,
            String reference,
            LocalDateTime paidAt,
            LocalDateTime createdAt) {
    }

    public static View from(Payment payment) {
        return new View(
                payment.getId(),
                payment.getBookingId(),
                payment.getStatus().name(),
                payment.getAmount().toPlainString(),
                payment.getCurrency(),
                payment.getGatewayReference(),
                payment.getPaidAt(),
                payment.getCreatedAt());
    }
}
