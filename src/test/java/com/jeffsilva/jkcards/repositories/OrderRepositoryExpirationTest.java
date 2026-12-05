package com.jeffsilva.jkcards.repositories;

import com.jeffsilva.jkcards.entities.Order;
import com.jeffsilva.jkcards.entities.Payment;
import com.jeffsilva.jkcards.entities.enums.OrderStatus;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.context.ActiveProfiles;

import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

@DataJpaTest
@ActiveProfiles("test")
class OrderRepositoryExpirationTest {

    @Autowired
    private OrderRepository repository;

    @Test
    void shouldFindOnlyAwaitingPaymentOrdersWithExpiredCheckouts() {
        Instant now = Instant.parse("2026-12-05T14:00:00Z");

        Long atDeadline = saveOrder(OrderStatus.WAITING_PAYMENT, now, false);
        Long alreadyExpired = saveOrder(
                OrderStatus.WAITING_PAYMENT, now.minusSeconds(60), false
        );

        saveOrder(OrderStatus.WAITING_PAYMENT, now.plusSeconds(60), false);
        saveOrder(OrderStatus.WAITING_PAYMENT, null, false);
        saveOrder(OrderStatus.WAITING_PAYMENT, now.minusSeconds(120), true);
        saveOrder(OrderStatus.PAID, now.minusSeconds(120), false);
        saveOrder(OrderStatus.CANCELED, now.minusSeconds(120), false);

        var result = repository.findExpiredCheckoutOrderIds(
                OrderStatus.WAITING_PAYMENT, now, PageRequest.of(0, 10)
        );

        assertEquals(List.of(alreadyExpired, atDeadline), result);
    }

    private Long saveOrder(OrderStatus status, Instant expiresAt, boolean stockReleased) {
        Order order = new Order();
        order.setStatus(status);
        order.setMoment(Instant.parse("2026-12-01T14:00:00Z"));
        if (stockReleased) {
            order.markStockReleased();
        }

        Payment payment = new Payment();
        payment.setOrder(order);
        payment.setCheckoutExpiresAt(expiresAt);
        order.setPayment(payment);

        return repository.saveAndFlush(order).getId();
    }
}
