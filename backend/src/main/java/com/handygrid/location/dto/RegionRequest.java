package com.handygrid.location.dto;

import jakarta.validation.constraints.*;

public record RegionRequest(@NotBlank @Size(max = 40) String code, @NotBlank @Size(max = 120) String name,
                            Boolean active) {
}
