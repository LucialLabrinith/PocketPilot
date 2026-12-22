package com.pocketpilot.payments;

import java.time.Instant;

public class PaymentResult {
    private String orderId;
    private String providerReference;
    private PaymentStatus status;
    private String message;
    private String authorizationRedirectUrl; // For 3DS, Bank OAuth, or UPI Intent
    private Instant processedAt;

    public PaymentResult() {}

    public PaymentResult(String orderId, String providerReference, PaymentStatus status,
                         String message, String authorizationRedirectUrl, Instant processedAt) {
        this.orderId = orderId;
        this.providerReference = providerReference;
        this.status = status;
        this.message = message;
        this.authorizationRedirectUrl = authorizationRedirectUrl;
        this.processedAt = processedAt;
    }

    public static PaymentResult success(String orderId, String providerReference, String message) {
        return new PaymentResult(orderId, providerReference, PaymentStatus.COMPLETED, message, null, Instant.now());
    }

    public static PaymentResult pendingAuthorization(String orderId, String providerReference, String redirectUrl) {
        return new PaymentResult(orderId, providerReference, PaymentStatus.AUTHORISED, "User authorization required", redirectUrl, Instant.now());
    }

    public static PaymentResult failed(String orderId, String message) {
        return new PaymentResult(orderId, null, PaymentStatus.FAILED, message, null, Instant.now());
    }

    public String getOrderId() { return orderId; }
    public void setOrderId(String orderId) { this.orderId = orderId; }

    public String getProviderReference() { return providerReference; }
    public void setProviderReference(String providerReference) { this.providerReference = providerReference; }

    public PaymentStatus getStatus() { return status; }
    public void setStatus(PaymentStatus status) { this.status = status; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }

    public String getAuthorizationRedirectUrl() { return authorizationRedirectUrl; }
    public void setAuthorizationRedirectUrl(String authorizationRedirectUrl) { this.authorizationRedirectUrl = authorizationRedirectUrl; }

    public Instant getProcessedAt() { return processedAt; }
    public void setProcessedAt(Instant processedAt) { this.processedAt = processedAt; }
}
