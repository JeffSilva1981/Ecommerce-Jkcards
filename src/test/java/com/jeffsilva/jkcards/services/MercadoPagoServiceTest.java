package com.jeffsilva.jkcards.services;

import com.jeffsilva.jkcards.entities.Order;
import com.jeffsilva.jkcards.entities.OrderItem;
import com.jeffsilva.jkcards.entities.Product;
import com.jeffsilva.jkcards.entities.enums.DeliveryMethod;
import com.mercadopago.MercadoPagoConfig;
import com.mercadopago.client.payment.PaymentClient;
import com.mercadopago.client.preference.PreferenceClient;
import com.mercadopago.client.preference.PreferenceRequest;
import com.mercadopago.core.MPRequestOptions;
import com.mercadopago.net.MPResultsResourcesPage;
import com.mercadopago.net.MPSearchRequest;
import com.mercadopago.resources.payment.Payment;
import com.mercadopago.resources.preference.Preference;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.OffsetDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.mockConstruction;
import static org.mockito.Mockito.mockStatic;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class MercadoPagoServiceTest {

    @Test
    void shouldSearchPaymentsByOrderIdAndOffset() throws Exception {
        MercadoPagoService service = new MercadoPagoService();
        ReflectionTestUtils.setField(service, "accessToken", "test-token");

        MPResultsResourcesPage<Payment> expectedPage =
                new MPResultsResourcesPage<>();

        try (var mockedClients = mockConstruction(
                PaymentClient.class,
                (client, context) -> when(client.search(
                        any(MPSearchRequest.class),
                        any(MPRequestOptions.class)
                )).thenReturn(expectedPage)
        )) {
            var result = service.searchPaymentsByOrderId(42L, 50);

            ArgumentCaptor<MPSearchRequest> requestCaptor =
                    ArgumentCaptor.forClass(MPSearchRequest.class);

            PaymentClient client = mockedClients.constructed().get(0);
            verify(client).search(
                    requestCaptor.capture(),
                    any(MPRequestOptions.class)
            );

            MPSearchRequest request = requestCaptor.getValue();
            assertEquals("42", request.getFilters().get("external_reference"));
            assertEquals(50, request.getOffset());
            assertEquals(50, request.getLimit());
            assertSame(expectedPage, result);
        }
    }

    @Test
    void shouldSetCheckoutAndPaymentExpirationThreeDaysAfterOrderCreation()
            throws Exception {
        MercadoPagoService service = new MercadoPagoService();
        ReflectionTestUtils.setField(service, "accessToken", "test-token");
        ReflectionTestUtils.setField(service, "frontendUrl", "https://example.test");
        ReflectionTestUtils.setField(service, "checkoutValidityDays", 3L);

        OffsetDateTime startsAt = OffsetDateTime.parse("2026-12-04T15:00:00Z");
        OffsetDateTime expectedExpiration = OffsetDateTime.parse("2026-12-07T15:00:00Z");

        Product product = new Product();
        product.setId(1L);
        product.setName("Test booster");

        Order order = new Order();
        order.setId(42L);
        order.setMoment(startsAt.toInstant());
        order.setDeliveryMethod(DeliveryMethod.PICKUP);
        order.getItems().add(new OrderItem(order, product, 1, 30.00));

        Preference providerResponse = mock(Preference.class);
        OffsetDateTime providerExpiration = expectedExpiration.plusMinutes(10);
        when(providerResponse.getExpirationDateTo()).thenReturn(providerExpiration);

        try (var mockedConfig = mockStatic(MercadoPagoConfig.class);
             var mockedClients = mockConstruction(
                     PreferenceClient.class,
                     (client, context) -> when(client.create(any(PreferenceRequest.class)))
                             .thenReturn(providerResponse)
             )) {
            var payment = service.createPaymentPreference(order);

            ArgumentCaptor<PreferenceRequest> requestCaptor =
                    ArgumentCaptor.forClass(PreferenceRequest.class);
            verify(mockedClients.constructed().get(0)).create(requestCaptor.capture());

            PreferenceRequest request = requestCaptor.getValue();
            assertEquals(Boolean.TRUE, request.getExpires());
            assertEquals(startsAt, request.getExpirationDateFrom());
            assertEquals(expectedExpiration, request.getExpirationDateTo());
            assertEquals(expectedExpiration, request.getDateOfExpiration());
            assertEquals(providerExpiration.toInstant(), payment.getCheckoutExpiresAt());
        }
    }
}
