package com.handygrid.payment.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

/**
 * Owner: Member 8 & Member 10
 * Purpose: The initialise request.
 *
 * <p>It deliberately has <strong>no amount and no currency field</strong>. The server derives both
 * from the booking, so even a client that tries to send them finds nowhere to put them.
 */
public record InitializePaymentRequest(
        @NotNull(message = "bookingId is required")
        @Positive(message = "bookingId must be a positive number")
        Integer bookingId) {
}
