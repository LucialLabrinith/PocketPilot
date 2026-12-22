package com.pocketpilot.currency;

import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * PocketPilot Multi-Currency Engine
 * 
 * Strict decimal arithmetic using BigDecimal (never floating-point).
 * Converts foreign-currency transactions, accounts, and investment assets into
 * the user's chosen base currency while preserving original amounts and tracking FX rates.
 */
@Service
public class CurrencyEngineService {

    private static final int FX_SCALE = 10;
    private static final int DISPLAY_MONEY_SCALE = 4;
    private static final RoundingMode DEFAULT_ROUNDING = RoundingMode.HALF_UP;

    // In-memory thread-safe rate table (synchronized with exchange_rates DB table)
    private final Map<String, BigDecimal> fxRates = new ConcurrentHashMap<>();

    public CurrencyEngineService() {
        // Initialize default baseline central bank cross-rates
        setRate("USD", "INR", new BigDecimal("84.1500000000"));
        setRate("INR", "USD", new BigDecimal("0.0118835413"));
        setRate("USD", "GBP", new BigDecimal("0.7712000000"));
        setRate("GBP", "USD", new BigDecimal("1.2966804979"));
        setRate("USD", "EUR", new BigDecimal("0.9230000000"));
        setRate("EUR", "USD", new BigDecimal("1.0834236186"));
        setRate("USD", "SGD", new BigDecimal("1.3210000000"));
        setRate("SGD", "USD", new BigDecimal("0.7570022710"));
        setRate("USD", "JPY", new BigDecimal("152.3500000000"));
        setRate("JPY", "USD", new BigDecimal("0.0065638333"));
        setRate("USD", "BRL", new BigDecimal("5.7600000000"));
        setRate("BRL", "USD", new BigDecimal("0.1736111111"));
        setRate("GBP", "INR", new BigDecimal("109.1156000000"));
        setRate("EUR", "INR", new BigDecimal("91.1700000000"));
        setRate("SGD", "INR", new BigDecimal("63.7017000000"));
    }

    public void setRate(String from, String to, BigDecimal rate) {
        if (from == null || to == null || rate == null) return;
        String pairKey = from.toUpperCase() + "_" + to.toUpperCase();
        fxRates.put(pairKey, rate.setScale(FX_SCALE, DEFAULT_ROUNDING));

        // Auto-calculate reciprocal if not set
        String inverseKey = to.toUpperCase() + "_" + from.toUpperCase();
        if (!fxRates.containsKey(inverseKey) && rate.compareTo(BigDecimal.ZERO) > 0) {
            BigDecimal inverse = BigDecimal.ONE.divide(rate, FX_SCALE, DEFAULT_ROUNDING);
            fxRates.put(inverseKey, inverse);
        }
    }

    public BigDecimal getExchangeRate(String from, String to) {
        if (from == null || to == null) return BigDecimal.ONE;
        String f = from.trim().toUpperCase();
        String t = to.trim().toUpperCase();
        if (f.equals(t)) return BigDecimal.ONE.setScale(FX_SCALE, DEFAULT_ROUNDING);

        String pair = f + "_" + t;
        BigDecimal directRate = fxRates.get(pair);
        if (directRate != null) return directRate;

        // Triangulate via USD if available
        BigDecimal fromToUsd = fxRates.get(f + "_USD");
        BigDecimal usdToTarget = fxRates.get("USD_" + t);
        if (fromToUsd != null && usdToTarget != null) {
            BigDecimal crossRate = fromToUsd.multiply(usdToTarget).setScale(FX_SCALE, DEFAULT_ROUNDING);
            fxRates.put(pair, crossRate);
            return crossRate;
        }

        // Fallback 1:1 if rate unknown
        return BigDecimal.ONE.setScale(FX_SCALE, DEFAULT_ROUNDING);
    }

    /**
     * Converts an amount from source currency to target currency using precision BigDecimal math.
     */
    public ConversionResult convert(BigDecimal amount, String fromCurrency, String targetCurrency) {
        if (amount == null) amount = BigDecimal.ZERO;
        BigDecimal rate = getExchangeRate(fromCurrency, targetCurrency);
        BigDecimal convertedAmount = amount.multiply(rate).setScale(DISPLAY_MONEY_SCALE, DEFAULT_ROUNDING);

        return new ConversionResult(
            amount,
            fromCurrency,
            convertedAmount,
            targetCurrency,
            rate,
            Instant.now(),
            true
        );
    }

    /**
     * Calculates consolidated Net Worth by converting diverse multi-currency asset and liability balances
     * into a single user-chosen base currency.
     */
    public ConsolidatedNetWorth calculateNetWorth(
        String baseCurrency,
        List<ValuedBalance> liquidAccounts,
        List<ValuedBalance> investments,
        List<ValuedBalance> fixedDeposits,
        List<ValuedBalance> loansLiabilities
    ) {
        BigDecimal totalLiquidBase = BigDecimal.ZERO;
        BigDecimal totalInvestmentsBase = BigDecimal.ZERO;
        BigDecimal totalFdBase = BigDecimal.ZERO;
        BigDecimal totalLiabilitiesBase = BigDecimal.ZERO;

        List<ConvertedBalanceItem> items = new ArrayList<>();

        if (liquidAccounts != null) {
            for (ValuedBalance b : liquidAccounts) {
                ConversionResult cr = convert(b.amount(), b.currency(), baseCurrency);
                totalLiquidBase = totalLiquidBase.add(cr.targetAmount());
                items.add(new ConvertedBalanceItem(b.title(), "LIQUID_ACCOUNT", b.amount(), b.currency(), cr.targetAmount(), baseCurrency, cr.rate()));
            }
        }

        if (investments != null) {
            for (ValuedBalance b : investments) {
                ConversionResult cr = convert(b.amount(), b.currency(), baseCurrency);
                totalInvestmentsBase = totalInvestmentsBase.add(cr.targetAmount());
                items.add(new ConvertedBalanceItem(b.title(), "INVESTMENT", b.amount(), b.currency(), cr.targetAmount(), baseCurrency, cr.rate()));
            }
        }

        if (fixedDeposits != null) {
            for (ValuedBalance b : fixedDeposits) {
                ConversionResult cr = convert(b.amount(), b.currency(), baseCurrency);
                totalFdBase = totalFdBase.add(cr.targetAmount());
                items.add(new ConvertedBalanceItem(b.title(), "FIXED_DEPOSIT", b.amount(), b.currency(), cr.targetAmount(), baseCurrency, cr.rate()));
            }
        }

        if (loansLiabilities != null) {
            for (ValuedBalance b : loansLiabilities) {
                ConversionResult cr = convert(b.amount(), b.currency(), baseCurrency);
                totalLiabilitiesBase = totalLiabilitiesBase.add(cr.targetAmount());
                items.add(new ConvertedBalanceItem(b.title(), "LIABILITY", b.amount(), b.currency(), cr.targetAmount(), baseCurrency, cr.rate()));
            }
        }

        BigDecimal totalAssetsBase = totalLiquidBase.add(totalInvestmentsBase).add(totalFdBase);
        BigDecimal netWorthBase = totalAssetsBase.subtract(totalLiabilitiesBase);

        return new ConsolidatedNetWorth(
            baseCurrency,
            totalAssetsBase,
            totalLiabilitiesBase,
            netWorthBase,
            totalLiquidBase,
            totalInvestmentsBase,
            totalFdBase,
            LocalDate.now(),
            items
        );
    }

    public Map<String, BigDecimal> getAllRates() {
        return Collections.unmodifiableMap(fxRates);
    }

    // DTO records
    public record ValuedBalance(String title, BigDecimal amount, String currency) {}
    public record ConversionResult(
        BigDecimal originalAmount,
        String originalCurrency,
        BigDecimal targetAmount,
        String targetCurrency,
        BigDecimal rate,
        Instant timestamp,
        boolean isConfirmed
    ) {}
    public record ConvertedBalanceItem(
        String title,
        String category,
        BigDecimal originalAmount,
        String originalCurrency,
        BigDecimal baseAmount,
        String baseCurrency,
        BigDecimal rateApplied
    ) {}
    public record ConsolidatedNetWorth(
        String baseCurrency,
        BigDecimal totalAssets,
        BigDecimal totalLiabilities,
        BigDecimal netWorth,
        BigDecimal liquidBalances,
        BigDecimal investmentsTotal,
        BigDecimal fixedDepositsTotal,
        LocalDate asOfDate,
        List<ConvertedBalanceItem> items
    ) {}
}
