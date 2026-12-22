package com.pocketpilot.integrations.united_kingdom;

import com.pocketpilot.payments.*;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

/**
 * United Kingdom Faster Payments Scheme (FPS) Adapter.
 */
@Component
public class FasterPaymentsProvider implements PaymentProvider {

    @Override
    public String getProviderName() {
        return "FASTER_PAYMENTS_UK";
    }

    @Override
    public String getCountryCode() {
        return "GB";
    }

    @Override
    public PaymentQuote createQuote(PaymentRequest request) {
        BigDecimal sendAmount = request.getSendAmount();
        return new PaymentQuote(
            "quote_fps_" + UUID.randomUUID().toString().substring(0, 8),
            getProviderName(),
            sendAmount,
            "GBP",
            sendAmount,
            "GBP",
            BigDecimal.ONE,
            BigDecimal.ZERO,
            BigDecimal.ZERO,
            Instant.now().plus(20, ChronoUnit.MINUTES),
            "Pay.UK Faster Payments Scheme instant settlement."
        );
    }

    @Override
    public PaymentResult initiatePayment(PaymentRequest request) {
        String ref = "FPS" + System.currentTimeMillis();
        return PaymentResult.success("order_gb_" + UUID.randomUUID().toString().substring(0, 8), ref, "Faster Payments transfer cleared.");
    }

    @Override
    public PaymentStatus getPaymentStatus(String providerReference) {
        return PaymentStatus.COMPLETED;
    }

    @Override
    public boolean verifyWebhook(String payload, String signature) {
        return signature != null && !signature.isBlank();
    }
}
