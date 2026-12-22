package com.pocketpilot.payments;

import java.math.BigDecimal;
import java.time.Instant;

public class PaymentQuote {
    private String quoteId;
    private String providerName;
    private BigDecimal sendAmount;
    private String sourceCurrency;
    private BigDecimal receiveAmount;
    private String destinationCurrency;
    private BigDecimal exchangeRate;
    private BigDecimal transferFee;
    private BigDecimal estimatedDeliveryMinutes;
    private Instant expiresAt;
    private String regulatoryDisclosure;

    public PaymentQuote() {}

    public PaymentQuote(String quoteId, String providerName, BigDecimal sendAmount, String sourceCurrency,
                        BigDecimal receiveAmount, String destinationCurrency, BigDecimal exchangeRate,
                        BigDecimal transferFee, BigDecimal estimatedDeliveryMinutes, Instant expiresAt,
                        String regulatoryDisclosure) {
        this.quoteId = quoteId;
        this.providerName = providerName;
        this.sendAmount = sendAmount;
        this.sourceCurrency = sourceCurrency;
        this.receiveAmount = receiveAmount;
        this.destinationCurrency = destinationCurrency;
        this.exchangeRate = exchangeRate;
        this.transferFee = transferFee;
        this.estimatedDeliveryMinutes = estimatedDeliveryMinutes;
        this.expiresAt = expiresAt;
        this.regulatoryDisclosure = regulatoryDisclosure;
    }

    public String getQuoteId() { return quoteId; }
    public void setQuoteId(String quoteId) { this.quoteId = quoteId; }

    public String getProviderName() { return providerName; }
    public void setProviderName(String providerName) { this.providerName = providerName; }

    public BigDecimal getSendAmount() { return sendAmount; }
    public void setSendAmount(BigDecimal sendAmount) { this.sendAmount = sendAmount; }

    public String getSourceCurrency() { return sourceCurrency; }
    public void setSourceCurrency(String sourceCurrency) { this.sourceCurrency = sourceCurrency; }

    public BigDecimal getReceiveAmount() { return receiveAmount; }
    public void setReceiveAmount(BigDecimal receiveAmount) { this.receiveAmount = receiveAmount; }

    public String getDestinationCurrency() { return destinationCurrency; }
    public void setDestinationCurrency(String destinationCurrency) { this.destinationCurrency = destinationCurrency; }

    public BigDecimal getExchangeRate() { return exchangeRate; }
    public void setExchangeRate(BigDecimal exchangeRate) { this.exchangeRate = exchangeRate; }

    public BigDecimal getTransferFee() { return transferFee; }
    public void setTransferFee(BigDecimal transferFee) { this.transferFee = transferFee; }

    public BigDecimal getEstimatedDeliveryMinutes() { return estimatedDeliveryMinutes; }
    public void setEstimatedDeliveryMinutes(BigDecimal estimatedDeliveryMinutes) { this.estimatedDeliveryMinutes = estimatedDeliveryMinutes; }

    public Instant getExpiresAt() { return expiresAt; }
    public void setExpiresAt(Instant expiresAt) { this.expiresAt = expiresAt; }

    public String getRegulatoryDisclosure() { return regulatoryDisclosure; }
    public void setRegulatoryDisclosure(String regulatoryDisclosure) { this.regulatoryDisclosure = regulatoryDisclosure; }
}
