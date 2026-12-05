package com.jeffsilva.jkcards.services;

import com.jeffsilva.jkcards.entities.enums.OrderStatus;
import com.jeffsilva.jkcards.repositories.OrderRepository;
import com.jeffsilva.jkcards.services.exceptions.DataBaseException;
import com.mercadopago.resources.payment.Payment;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
public class OrderExpirationPreviewService {

    private final OrderRepository orderRepository;
    private final MercadoPagoService mercadoPagoService;

    public OrderExpirationPreviewService(
            OrderRepository orderRepository,
            MercadoPagoService mercadoPagoService) {
        this.orderRepository = orderRepository;
        this.mercadoPagoService = mercadoPagoService;
    }

    public List<Preview> preview(Instant now, PageRequest pageRequest) {
        return orderRepository.findExpiredCheckoutOrderIds(
                        OrderStatus.WAITING_PAYMENT, now, pageRequest
                )
                .stream()
                .map(orderId -> new Preview(orderId, classify(orderId)))
                .toList();
    }

    private Decision classify(Long orderId) {
        try {
            var page = mercadoPagoService.searchPaymentsByOrderId(orderId, 0);
            if (page == null || page.getResults() == null) {
                return Decision.INCOMPLETE_PAYMENT_SEARCH;
            }

            List<Payment> payments = page.getResults();
            if (hasStatus(payments, "approved")) {
                return Decision.APPROVED_PAYMENT;
            }
            if (hasStatus(payments, "pending") || hasStatus(payments, "in_process")) {
                return Decision.PAYMENT_IN_PROGRESS;
            }

            if (page.getPaging() == null
                    || page.getPaging().getOffset() != 0
                    || page.getPaging().getTotal() != payments.size()) {
                return Decision.INCOMPLETE_PAYMENT_SEARCH;
            }

            return payments.isEmpty()
                    ? Decision.CANCELLATION_CANDIDATE
                    : Decision.PAYMENT_REQUIRES_REVIEW;
        } catch (DataBaseException exception) {
            return Decision.PROVIDER_UNAVAILABLE;
        }
    }

    private boolean hasStatus(List<Payment> payments, String expectedStatus) {
        return payments.stream()
                .anyMatch(payment -> payment != null
                        && expectedStatus.equalsIgnoreCase(payment.getStatus()));
    }

    public record Preview(Long orderId, Decision decision) {
    }

    public enum Decision {
        APPROVED_PAYMENT,
        PAYMENT_IN_PROGRESS,
        INCOMPLETE_PAYMENT_SEARCH,
        PROVIDER_UNAVAILABLE,
        PAYMENT_REQUIRES_REVIEW,
        CANCELLATION_CANDIDATE
    }
}
