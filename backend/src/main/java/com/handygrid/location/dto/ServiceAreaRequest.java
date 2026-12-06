package com.handygrid.location.dto;

import jakarta.validation.constraints.*;

public record ServiceAreaRequest(@NotNull @Positive Long cityId, @Size(max = 120) String area) {
}
