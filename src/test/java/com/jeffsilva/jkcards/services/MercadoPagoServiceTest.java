package com.jeffsilva.jkcards.services;

import com.mercadopago.client.payment.PaymentClient;
import com.mercadopago.core.MPRequestOptions;
import com.mercadopago.net.MPResultsResourcesPage;
import com.mercadopago.net.MPSearchRequest;
import com.mercadopago.resources.payment.Payment;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mockConstruction;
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
}
