package com.pocketpilot.payments;

/**
 * PocketPilot Country Adapter Interface for Payment Providers.
 * 
 * Implemented by domestic and international payment partners
 * (e.g. UPI/NPCI in India, ACH/FedNow in US, FasterPayments in UK,
 * SEPA in EU, PayNow in Singapore, Pix in Brazil, Wise for Cross-Border).
 */
public interface PaymentProvider {

    /**
     * Unique identifier for the payment provider (e.g. "UPI_NPCI", "ACH_FEDNOW", "WISE_GLOBAL")
     */
    String getProviderName();

    /**
     * ISO 3166-1 alpha-2 country code (or "GLOBAL" for cross-border)
     */
    String getCountryCode();

    /**
     * Generates a binding quote containing fees, net exchange rate, and quote expiration
     */
    PaymentQuote createQuote(PaymentRequest request);

    /**
     * Initiates the payment order with the provider
     */
    PaymentResult initiatePayment(PaymentRequest request);

    /**
     * Polls or queries the current status of the payment at the provider
     */
    PaymentStatus getPaymentStatus(String providerReference);

    /**
     * Cryptographically verifies incoming provider webhook signatures
     */
    boolean verifyWebhook(String payload, String signature);
}
