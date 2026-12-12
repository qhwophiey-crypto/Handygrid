package com.handygrid.location.dto;

import jakarta.validation.constraints.*;

public record CityRequest(@NotNull @Positive Integer regionId, @NotBlank @Size(max = 60) String code,
                          @NotBlank @Size(max = 120) String name, Boolean active) {
}
