package com.handygrid.location.dto;

import jakarta.validation.constraints.*;

public record ServiceAreaRequest(@NotNull @Positive Integer cityId, @Size(max = 120) String area) {
}
