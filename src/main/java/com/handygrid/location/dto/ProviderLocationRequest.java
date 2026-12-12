package com.handygrid.location.dto;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record ProviderLocationRequest(@NotBlank @Size(max = 60) String label,
                                      @NotBlank @Size(max = 255) String addressLine1,
                                      @Size(max = 255) String addressLine2, @Size(max = 120) String area,
                                      @NotNull @Positive Integer cityId,
                                      @Size(min = 2, max = 2) String countryCode,
                                      @NotNull @DecimalMin("-90") @DecimalMax("90") BigDecimal latitude,
                                      @NotNull @DecimalMin("-180") @DecimalMax("180") BigDecimal longitude,
                                      Boolean isPrimary) {
}
