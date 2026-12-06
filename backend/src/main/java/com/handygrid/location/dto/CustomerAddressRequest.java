package com.handygrid.location.dto;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record CustomerAddressRequest(@Size(max = 60) String label, @Size(max = 160) String recipientName,
                                     @Size(max = 30) String phoneNumber,
                                     @NotBlank @Size(max = 255) String addressLine1,
                                     @Size(max = 255) String addressLine2, @Size(max = 120) String area,
                                     @NotBlank @Size(max = 120) String city, @NotBlank @Size(max = 120) String region,
                                     Long regionId, Long cityId,
                                     @Pattern(regexp = "[A-Za-z]{2}") String countryCode,
                                     @Size(max = 20) String postalCode,
                                     @DecimalMin("-90") @DecimalMax("90") BigDecimal latitude,
                                     @DecimalMin("-180") @DecimalMax("180") BigDecimal longitude, Boolean isDefault) {
}
