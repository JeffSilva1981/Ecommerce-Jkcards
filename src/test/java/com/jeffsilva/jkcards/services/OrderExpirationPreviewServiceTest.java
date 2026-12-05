package com.jeffsilva.jkcards.services;

import com.jeffsilva.jkcards.entities.enums.OrderStatus;
import com.jeffsilva.jkcards.repositories.OrderRepository;
import com.jeffsilva.jkcards.services.OrderExpirationPreviewService.Preview;
import com.jeffsilva.jkcards.services.exceptions.DataBaseException;
import com.mercadopago.net.MPResultsResourcesPage;
import com.mercadopago.resources.ResultsPaging;
import com.mercadopago.resources.payment.Payment;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageRequest;

import java.time.Instant;
import java.util.List;

import static com.jeffsilva.jkcards.services.OrderExpirationPreviewService.Decision.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OrderExpirationPreviewServiceTest {

    @Mock
    private OrderRepository orderRepository;

    @Mock
    private MercadoPagoService mercadoPagoService;

    @InjectMocks
    private OrderExpirationPreviewService service;

    @Test
    void shouldClassifyExpiredOrdersWithoutChangingTheirState() {
        Instant now = Instant.parse("2026-12-05T14:00:00Z");
        PageRequest batch = PageRequest.of(0, 20);
        when(orderRepository.findExpiredCheckoutOrderIds(
                OrderStatus.WAITING_PAYMENT, now, batch
        )).thenReturn(List.of(1L, 2L, 3L, 4L, 5L, 6L, 7L));

        doReturn(page(0, List.of()))
                .when(mercadoPagoService).searchPaymentsByOrderId(1L, 0);
        doReturn(page(1, List.of(paymentWithStatus("approved"))))
                .when(mercadoPagoService).searchPaymentsByOrderId(2L, 0);
        doReturn(page(1, List.of(paymentWithStatus("pending"))))
                .when(mercadoPagoService).searchPaymentsByOrderId(3L, 0);
        doReturn(page(1, List.of(paymentWithStatus("in_process"))))
                .when(mercadoPagoService).searchPaymentsByOrderId(4L, 0);
        when(mercadoPagoService.searchPaymentsByOrderId(5L, 0))
                .thenThrow(new DataBaseException("Provider unavailable"));
        doReturn(page(2, List.of(paymentWithStatus("rejected"))))
                .when(mercadoPagoService).searchPaymentsByOrderId(6L, 0);
        doReturn(page(1, List.of(paymentWithStatus("rejected"))))
                .when(mercadoPagoService).searchPaymentsByOrderId(7L, 0);

        assertEquals(List.of(
                new Preview(1L, CANCELLATION_CANDIDATE),
                new Preview(2L, APPROVED_PAYMENT),
                new Preview(3L, PAYMENT_IN_PROGRESS),
                new Preview(4L, PAYMENT_IN_PROGRESS),
                new Preview(5L, PROVIDER_UNAVAILABLE),
                new Preview(6L, INCOMPLETE_PAYMENT_SEARCH),
                new Preview(7L, PAYMENT_REQUIRES_REVIEW)
        ), service.preview(now, batch));

        verify(orderRepository).findExpiredCheckoutOrderIds(
                OrderStatus.WAITING_PAYMENT, now, batch
        );
        verifyNoMoreInteractions(orderRepository);
    }

    @Test
    void shouldSkipProviderWhenThereAreNoExpiredOrders() {
        Instant now = Instant.parse("2026-12-05T14:00:00Z");
        PageRequest batch = PageRequest.of(0, 20);
        when(orderRepository.findExpiredCheckoutOrderIds(
                OrderStatus.WAITING_PAYMENT, now, batch
        )).thenReturn(List.of());

        assertEquals(List.of(), service.preview(now, batch));
        verifyNoInteractions(mercadoPagoService);
    }

    private MPResultsResourcesPage<Payment> page(int total, List<Payment> payments) {
        var page = new MPResultsResourcesPage<Payment>();
        page.setResults(payments);
        ResultsPaging paging = mock(ResultsPaging.class);
        lenient().when(paging.getTotal()).thenReturn(total);
        page.setPaging(paging);
        return page;
    }

    private Payment paymentWithStatus(String status) {
        Payment payment = mock(Payment.class);
        when(payment.getStatus()).thenReturn(status);
        return payment;
    }
}
