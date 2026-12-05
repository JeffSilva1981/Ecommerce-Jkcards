package com.jeffsilva.jkcards.controllers;

import com.jeffsilva.jkcards.dtos.AddProductImageRequest;
import com.jeffsilva.jkcards.dtos.ProductImageDto;
import com.jeffsilva.jkcards.services.CloudinaryService;
import com.jeffsilva.jkcards.services.ProductService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ProductController.class)
@Import(ProductImageControllerTests.MethodSecurityConfig.class)
class ProductImageControllerTests {

    private static final String IMAGE_URL = "https://example.com/second.jpg";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ProductService service;

    @MockitoBean
    private CloudinaryService cloudinaryService;

    @Test
    @WithMockUser(roles = "ADMIN")
    void addImageShouldReturnCreatedForAdmin() throws Exception {
        when(service.addImage(1L, new AddProductImageRequest(IMAGE_URL)))
                .thenReturn(new ProductImageDto(10L, IMAGE_URL, 1));

        mockMvc.perform(post("/products/1/images")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"url": "%s"}
                                """.formatted(IMAGE_URL)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(10))
                .andExpect(jsonPath("$.url").value(IMAGE_URL))
                .andExpect(jsonPath("$.position").value(1));
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void addImageShouldReturnBadRequestWhenUrlIsBlank() throws Exception {
        mockMvc.perform(post("/products/1/images")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"url": " "}
                                """))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser(roles = "USER")
    void addImageShouldReturnForbiddenForNonAdmin() throws Exception {
        mockMvc.perform(post("/products/1/images")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"url": "%s"}
                                """.formatted(IMAGE_URL)))
                .andExpect(status().isForbidden());

        verifyNoInteractions(service);
    }

    @TestConfiguration(proxyBeanMethods = false)
    @EnableMethodSecurity
    static class MethodSecurityConfig {
    }
}
