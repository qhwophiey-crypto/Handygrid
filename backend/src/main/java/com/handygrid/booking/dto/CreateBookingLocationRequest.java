package com.handygrid.booking.dto;

import jakarta.validation.constraints.*;

public record CreateBookingLocationRequest(@NotNull @Positive Long providerId, @NotNull @Positive Long addressId) {
}
