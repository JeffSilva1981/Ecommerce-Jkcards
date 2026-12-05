package com.jeffsilva.jkcards.services;

import com.jeffsilva.jkcards.dtos.AddProductImageRequest;
import com.jeffsilva.jkcards.dtos.ProductDto;
import com.jeffsilva.jkcards.entities.Product;
import com.jeffsilva.jkcards.entities.ProductImage;
import com.jeffsilva.jkcards.repositories.ProductRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

@DataJpaTest
@ActiveProfiles("test")
@Import(ProductService.class)
class ProductCoverIntegrationTests {

    private static final String COVER_URL = "https://example.com/cover.jpg";
    private static final String NEXT_URL = "https://example.com/next.jpg";

    @Autowired
    private ProductService service;

    @Autowired
    private ProductRepository repository;

    @Autowired
    private EntityManager entityManager;

    @Test
    void updateShouldPersistCoverWhenProductHasNoImages() {
        Long productId = repository.saveAndFlush(newProduct()).getId();
        entityManager.clear();

        ProductDto response = service.update(productId, updateRequest(COVER_URL));

        assertEquals(COVER_URL, response.getImgUrl());
        assertEquals(1, response.getImages().size());
        assertNotNull(response.getImages().get(0).id());
        assertEquals(0, response.getImages().get(0).position());

        entityManager.clear();
        Product saved = repository.findById(productId).orElseThrow();

        assertEquals(COVER_URL, saved.getImgUrl());
        assertEquals(1, saved.getImages().size());
        assertEquals(COVER_URL, saved.getImages().get(0).getUrl());
        assertEquals(0, saved.getImages().get(0).getPosition());
    }

    @Test
    void updateShouldPromoteNextImageWhenCoverIsRemoved() {
        Product product = newProduct();
        product.setImgUrl(COVER_URL);
        product.getImages().add(new ProductImage(product, COVER_URL, 0));
        ProductImage nextImage = new ProductImage(product, NEXT_URL, 1);
        product.getImages().add(nextImage);

        Long productId = repository.saveAndFlush(product).getId();
        Long nextImageId = nextImage.getId();
        entityManager.clear();

        ProductDto response = service.update(productId, updateRequest(null));

        assertEquals(NEXT_URL, response.getImgUrl());
        assertEquals(1, response.getImages().size());
        assertEquals(nextImageId, response.getImages().get(0).id());
        assertEquals(0, response.getImages().get(0).position());

        entityManager.clear();
        Product saved = repository.findById(productId).orElseThrow();

        assertEquals(NEXT_URL, saved.getImgUrl());
        assertEquals(1, saved.getImages().size());
        assertEquals(nextImageId, saved.getImages().get(0).getId());
        assertEquals(0, saved.getImages().get(0).getPosition());
    }

    @Test
    void addImageShouldAppendImageWithoutChangingCover() {
        Product product = newProduct();
        product.setImgUrl(COVER_URL);
        product.getImages().add(new ProductImage(product, COVER_URL, 0));

        Long productId = repository.saveAndFlush(product).getId();
        entityManager.clear();

        var addedImage = service.addImage(
                productId,
                new AddProductImageRequest(NEXT_URL)
        );

        assertNotNull(addedImage.id());
        assertEquals(NEXT_URL, addedImage.url());
        assertEquals(1, addedImage.position());

        entityManager.clear();
        Product saved = repository.findById(productId).orElseThrow();

        assertEquals(COVER_URL, saved.getImgUrl());
        assertEquals(2, saved.getImages().size());
        assertEquals(COVER_URL, saved.getImages().get(0).getUrl());
        assertEquals(addedImage.id(), saved.getImages().get(1).getId());
    }

    private Product newProduct() {
        Product product = new Product();
        product.setName("Test product");
        product.setDescription("Product used to test image persistence.");
        product.setPrice(10.0);
        product.setStockQuantity(5);
        return product;
    }

    private ProductDto updateRequest(String imgUrl) {
        return new ProductDto(
                null, "Test product", "Product used to test image persistence.",
                10.0, imgUrl, 5, null, null, null, null
        );
    }
}