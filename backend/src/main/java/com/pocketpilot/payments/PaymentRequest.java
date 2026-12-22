package com.pocketpilot.payments;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Map;

public class PaymentRequest {
    private String userId;
    private String sourceAccountId;
    private String recipientIdentifier; // UPI ID, IBAN, Routing+Account, Pix key, PayNow
    private String recipientName;
    private BigDecimal sendAmount;
    private String sourceCurrency;
    private String destinationCountry;
    private String destinationCurrency;
    private String purposeCode;
    private String idempotencyKey;
    private Map<String, String> metadata;

    public PaymentRequest() {}

    public PaymentRequest(String userId, String sourceAccountId, String recipientIdentifier,
                          String recipientName, BigDecimal sendAmount, String sourceCurrency,
                          String destinationCountry, String destinationCurrency,
                          String purposeCode, String idempotencyKey) {
        this.userId = userId;
        this.sourceAccountId = sourceAccountId;
        this.recipientIdentifier = recipientIdentifier;
        this.recipientName = recipientName;
        this.sendAmount = sendAmount;
        this.sourceCurrency = sourceCurrency;
        this.destinationCountry = destinationCountry;
        this.destinationCurrency = destinationCurrency;
        this.purposeCode = purposeCode;
        this.idempotencyKey = idempotencyKey;
    }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getSourceAccountId() { return sourceAccountId; }
    public void setSourceAccountId(String sourceAccountId) { this.sourceAccountId = sourceAccountId; }

    public String getRecipientIdentifier() { return recipientIdentifier; }
    public void setRecipientIdentifier(String recipientIdentifier) { this.recipientIdentifier = recipientIdentifier; }

    public String getRecipientName() { return recipientName; }
    public void setRecipientName(String recipientName) { this.recipientName = recipientName; }

    public BigDecimal getSendAmount() { return sendAmount; }
    public void setSendAmount(BigDecimal sendAmount) { this.sendAmount = sendAmount; }

    public String getSourceCurrency() { return sourceCurrency; }
    public void setSourceCurrency(String sourceCurrency) { this.sourceCurrency = sourceCurrency; }

    public String getDestinationCountry() { return destinationCountry; }
    public void setDestinationCountry(String destinationCountry) { this.destinationCountry = destinationCountry; }

    public String getDestinationCurrency() { return destinationCurrency; }
    public void setDestinationCurrency(String destinationCurrency) { this.destinationCurrency = destinationCurrency; }

    public String getPurposeCode() { return purposeCode; }
    public void setPurposeCode(String purposeCode) { this.purposeCode = purposeCode; }

    public String getIdempotencyKey() { return idempotencyKey; }
    public void setIdempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; }

    public Map<String, String> getMetadata() { return metadata; }
    public void setMetadata(Map<String, String> metadata) { this.metadata = metadata; }
}
