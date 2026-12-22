package com.pocketpilot.payments;

import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * PocketPilot Central Payment Service.
 * Manages domestic and cross-border payment orders, enforces idempotency,
 * routes through the appropriate Country Adapter, and ensures immutable audit records.
 */
@Service
public class PaymentService {

    private final Map<String, PaymentProvider> providersByCountry = new HashMap<>();
    private final Map<String, PaymentProvider> providersByName = new HashMap<>();
    private final Map<String, PaymentOrderRecord> paymentOrders = new ConcurrentHashMap<>();
    private final Map<String, String> idempotencyIndex = new ConcurrentHashMap<>();

    public PaymentService(List<PaymentProvider> providers) {
        if (providers != null) {
            for (PaymentProvider p : providers) {
                providersByCountry.put(p.getCountryCode().toUpperCase(), p);
                providersByName.put(p.getProviderName().toUpperCase(), p);
            }
        }
    }

    public PaymentProvider resolveProvider(String sourceCountry, String destinationCountry) {
        boolean isDomestic = sourceCountry != null && sourceCountry.equalsIgnoreCase(destinationCountry);
        if (isDomestic && providersByCountry.containsKey(sourceCountry.toUpperCase())) {
            return providersByCountry.get(sourceCountry.toUpperCase());
        }
        // Route to cross-border provider
        if (providersByCountry.containsKey("GLOBAL")) {
            return providersByCountry.get("GLOBAL");
        }
        // Fallback to first available provider
        return providersByName.values().stream().findFirst().orElseThrow(() -> new IllegalStateException("No payment provider configured"));
    }

    /**
     * Generates a binding payment quote
     */
    public PaymentQuote requestQuote(PaymentRequest request) {
        PaymentProvider provider = resolveProvider(request.getSourceAccountId(), request.getDestinationCountry());
        PaymentQuote quote = provider.createQuote(request);

        // Record temporary order state as QUOTED
        String orderId = "order_" + UUID.randomUUID().toString().substring(0, 8);
        PaymentOrderRecord record = new PaymentOrderRecord(
            orderId,
            request.getUserId(),
            provider.getProviderName(),
            PaymentStatus.QUOTED,
            request,
            quote,
            null,
            Instant.now()
        );
        paymentOrders.put(orderId, record);
        return quote;
    }

    /**
     * Executes the payment with strict idempotency protection
     */
    public PaymentResult executePayment(PaymentRequest request) {
        String key = request.getIdempotencyKey();
        if (key != null && idempotencyIndex.containsKey(key)) {
            String existingOrderId = idempotencyIndex.get(key);
            PaymentOrderRecord existingRecord = paymentOrders.get(existingOrderId);
            if (existingRecord != null) {
                return new PaymentResult(
                    existingRecord.orderId(),
                    existingRecord.providerReference(),
                    existingRecord.status(),
                    "Idempotent duplicate request returned existing order.",
                    null,
                    existingRecord.createdAt()
                );
            }
        }

        PaymentProvider provider = resolveProvider(request.getSourceAccountId(), request.getDestinationCountry());
        PaymentResult result = provider.initiatePayment(request);

        String orderId = result.getOrderId() != null ? result.getOrderId() : ("order_" + UUID.randomUUID().toString().substring(0, 8));
        PaymentOrderRecord record = new PaymentOrderRecord(
            orderId,
            request.getUserId(),
            provider.getProviderName(),
            result.getStatus(),
            request,
            null,
            result.getProviderReference(),
            Instant.now()
        );

        paymentOrders.put(orderId, record);
        if (key != null) {
            idempotencyIndex.put(key, orderId);
        }

        return result;
    }

    public PaymentOrderRecord getOrder(String orderId) {
        return paymentOrders.get(orderId);
    }

    public List<PaymentOrderRecord> getUserOrders(String userId) {
        List<PaymentOrderRecord> userList = new ArrayList<>();
        for (PaymentOrderRecord r : paymentOrders.values()) {
            if (userId != null && userId.equals(r.userId())) {
                userList.add(r);
            }
        }
        return userList;
    }

    public record PaymentOrderRecord(
        String orderId,
        String userId,
        String providerName,
        PaymentStatus status,
        PaymentRequest request,
        PaymentQuote quote,
        String providerReference,
        Instant createdAt
    ) {}
}
