package com.pocketpilot.payments;

import com.pocketpilot.currency.CurrencyEngineService;
import com.pocketpilot.integrations.crossborder.WiseInternationalPaymentProvider;
import com.pocketpilot.integrations.india.UpiPaymentProvider;
import com.pocketpilot.integrations.united_states.AchPaymentProvider;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class PaymentEngineTest {

    private PaymentService paymentService;

    @BeforeEach
    void setUp() {
        CurrencyEngineService currencyEngine = new CurrencyEngineService();
        UpiPaymentProvider upi = new UpiPaymentProvider(currencyEngine);
        AchPaymentProvider ach = new AchPaymentProvider();
        WiseInternationalPaymentProvider wise = new WiseInternationalPaymentProvider(currencyEngine);

        paymentService = new PaymentService(List.of(upi, ach, wise));
    }

    @Test
    void testDomesticUpiPaymentQuoteAndExecution() {
        PaymentRequest request = new PaymentRequest(
            "user_in",
            "acc_in_01",
            "merchant@okaxis",
            "Starbucks Coffee India",
            new BigDecimal("350.00"),
            "INR",
            "IN",
            "INR",
            "RETAIL_PURCHASE",
            "idemp_" + UUID.randomUUID()
        );

        PaymentQuote quote = paymentService.requestQuote(request);
        assertNotNull(quote);
        assertEquals("UPI_NPCI_INDIA", quote.getProviderName());
        assertEquals(BigDecimal.ZERO, quote.getTransferFee()); // Retail UPI free

        PaymentResult result = paymentService.executePayment(request);
        assertNotNull(result);
        assertEquals(PaymentStatus.COMPLETED, result.getStatus());
        assertNotNull(result.getProviderReference());
    }

    @Test
    void testIdempotencyProtectionAgainstDuplicatePaymentExecution() {
        String uniqueKey = "idemp_test_" + System.currentTimeMillis();
        PaymentRequest request = new PaymentRequest(
            "user_us",
            "acc_us_01",
            "vendor@ach.org",
            "Cloud Services Inc",
            new BigDecimal("500.00"),
            "USD",
            "US",
            "USD",
            "BUSINESS_EXPENSE",
            uniqueKey
        );

        PaymentResult firstAttempt = paymentService.executePayment(request);
        PaymentResult duplicateAttempt = paymentService.executePayment(request);

        assertNotNull(firstAttempt);
        assertNotNull(duplicateAttempt);
        assertEquals(firstAttempt.getOrderId(), duplicateAttempt.getOrderId());
        assertEquals(firstAttempt.getProviderReference(), duplicateAttempt.getProviderReference());
        assertTrue(duplicateAttempt.getMessage().contains("Idempotent duplicate"));
    }
}
