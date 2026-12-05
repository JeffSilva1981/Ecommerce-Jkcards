package com.jeffsilva.jkcards.services;

import com.jeffsilva.jkcards.entities.Order;
import com.jeffsilva.jkcards.entities.Payment;
import com.jeffsilva.jkcards.entities.User;
import com.jeffsilva.jkcards.entities.enums.OrderStatus;
import com.jeffsilva.jkcards.repositories.OrderRepository;
import com.jeffsilva.jkcards.repositories.UserRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class AdminOrderSearchTests {
    @Autowired OrderService service;
    @Autowired OrderRepository orders;
    @Autowired UserRepository users;
    @Autowired EntityManager entityManager;

    private User client(String name) {
        User user = new User();
        user.setName(name);
        user.setEmail(name + "@example.test");
        return users.save(user);
    }
    private Order order(User client, OrderStatus status, String moment) {
        return orders.save(new Order(null, Instant.parse(moment), status, client, null));
    }
    @Test
    void combinesFiltersBeforePaginationAndIncludesTheWholeLastDay() {
        User maria = client("Search Maria");
        var first = order(maria, OrderStatus.PAID, "2026-09-20T03:00:00Z");
        var last = order(maria, OrderStatus.PAID, "2026-09-21T02:59:59Z");
        order(maria, OrderStatus.PAID, "2026-09-21T03:00:00Z");
        order(maria, OrderStatus.CANCELED, "2026-09-20T12:00:00Z");
        order(client("Other Client"), OrderStatus.PAID, "2026-09-20T12:00:00Z");
        var page = service.findFiltered(null, "search MARIA", OrderStatus.PAID,
                Instant.parse("2026-09-20T03:00:00Z"), Instant.parse("2026-09-21T03:00:00Z"),
                PageRequest.of(0, 1, Sort.by("id").descending()));
        assertThat(page.getTotalElements()).isEqualTo(2);
        assertThat(page.getContent().getFirst().getId()).isEqualTo(last.getId());
        var second = service.findFiltered(null, "search MARIA", OrderStatus.PAID,
                Instant.parse("2026-09-20T03:00:00Z"), Instant.parse("2026-09-21T03:00:00Z"),
                PageRequest.of(1, 1, Sort.by("id").descending()));
        assertThat(second.getContent().getFirst().getId()).isEqualTo(first.getId());
    }
    @Test
    void findsExactOrderNumberAndTreatsWildcardsAsLiteralText() {
        var user = client("Literal %_ Client");
        var order = order(user, OrderStatus.PAID, "2026-09-20T12:00:00Z");
        var byId = service.findFiltered(null, "#" + order.getId(), null, null, null, PageRequest.of(0, 10));
        assertThat(byId.getContent()).extracting("id").containsExactly(order.getId());
        var byName = service.findFiltered(null, "%_", null, null, null, PageRequest.of(0, 10));
        assertThat(byName.getContent()).extracting("id").containsExactly(order.getId());
    }

    @Test
    void hidesArchivedOrderUntilALateApprovalRequiresReconciliation() {
        var customer = client("Archive Customer");
        var order = new Order(
                null, Instant.parse("2026-12-01T12:00:00Z"),
                OrderStatus.CANCELED, customer, null
        );
        order.markStockReleased();
        Payment payment = new Payment();
        payment.setOrder(order);
        payment.setPaymentStatus("pending");
        order.setPayment(payment);
        Long orderId = orders.saveAndFlush(order).getId();
        Long customerId = customer.getId();
        entityManager.clear();

        service.delete(orderId);
        orders.flush();
        entityManager.clear();

        var archivedOrder = orders.findById(orderId).orElseThrow();
        assertThat(archivedOrder.getArchivedAt()).isNotNull();
        assertThat(archivedOrder.getPayment().getPaymentStatus()).isEqualTo("pending");
        assertThat(orders.findByClientId(customerId, PageRequest.of(0, 10)).getContent())
                .extracting(Order::getId).contains(orderId);
        assertThat(service.findFiltered(null, "#" + orderId, null, null, null,
                PageRequest.of(0, 10)).getTotalElements()).isZero();

        archivedOrder.getPayment().setPaymentStatus("approved");
        orders.flush();
        entityManager.clear();

        var results = service.findFiltered(null, "#" + orderId, null, null, null,
                PageRequest.of(0, 10));
        assertThat(results.getContent()).extracting("id").containsExactly(orderId);
    }
}
