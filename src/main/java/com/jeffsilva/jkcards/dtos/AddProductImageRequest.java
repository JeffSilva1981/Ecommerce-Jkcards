package com.jeffsilva.jkcards.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AddProductImageRequest(
        @NotBlank
        @Size(max = 255)
        String url
) {
}
