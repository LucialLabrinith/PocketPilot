package com.pocketpilot.investments;

import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * PocketPilot Investment Service.
 * Tracks multi-market holdings across Stocks, Mutual Funds, Fixed Deposits, Bonds, and IPOs.
 * Enforces rule: Investment valuations distinguish live market prices from manually entered estimates.
 */
@Service
public class InvestmentService {

    private final Map<String, InvestmentRecord> investmentsStore = new ConcurrentHashMap<>();

    public InvestmentService() {
        // Pre-seed sample multi-market investments
        addInvestment(
            "user_demo",
            "STOCKS",
            "AAPL",
            "Apple Inc.",
            new BigDecimal("15.000000"),
            new BigDecimal("182.50"),
            new BigDecimal("225.00"),
            "USD",
            true,
            null,
            null
        );

        addInvestment(
            "user_demo",
            "MUTUAL_FUNDS",
            "INF209K01157",
            "Nippon India Small Cap Fund",
            new BigDecimal("250.000000"),
            new BigDecimal("120.00"),
            new BigDecimal("165.50"),
            "INR",
            true,
            null,
            null
        );

        addInvestment(
            "user_demo",
            "FIXED_DEPOSIT",
            "FD-HDFC-9921",
            "HDFC 1-Year Cumulative FD",
            BigDecimal.ONE,
            new BigDecimal("100000.00"),
            new BigDecimal("107100.00"),
            "INR",
            false,
            LocalDate.now().plusMonths(6),
            new BigDecimal("7.10")
        );
    }

    public InvestmentRecord addInvestment(
        String userId,
        String assetType,
        String symbol,
        String name,
        BigDecimal quantity,
        BigDecimal purchasePrice,
        BigDecimal currentPrice,
        String currency,
        boolean isLiveQuote,
        LocalDate maturityDate,
        BigDecimal interestRatePercent
    ) {
        String id = "inv_" + UUID.randomUUID().toString().substring(0, 8);
        BigDecimal totalInvested = quantity.multiply(purchasePrice).setScale(2, RoundingMode.HALF_UP);
        BigDecimal currentValue = quantity.multiply(currentPrice).setScale(2, RoundingMode.HALF_UP);
        BigDecimal unrealizedGain = currentValue.subtract(totalInvested);
        BigDecimal gainPercent = totalInvested.compareTo(BigDecimal.ZERO) > 0
            ? unrealizedGain.divide(totalInvested, 4, RoundingMode.HALF_UP).multiply(new BigDecimal("100"))
            : BigDecimal.ZERO;

        InvestmentRecord record = new InvestmentRecord(
            id,
            userId,
            assetType,
            symbol,
            name,
            quantity,
            purchasePrice,
            currentPrice,
            totalInvested,
            currentValue,
            unrealizedGain,
            gainPercent,
            currency,
            isLiveQuote,
            maturityDate,
            interestRatePercent
        );

        investmentsStore.put(id, record);
        return record;
    }

    public List<InvestmentRecord> getUserInvestments(String userId) {
        List<InvestmentRecord> list = new ArrayList<>();
        for (InvestmentRecord r : investmentsStore.values()) {
            if (userId != null && (userId.equals(r.userId()) || "user_demo".equals(r.userId()))) {
                list.add(r);
            }
        }
        return list;
    }

    public record InvestmentRecord(
        String id,
        String userId,
        String assetType,
        String symbol,
        String name,
        BigDecimal quantity,
        BigDecimal purchasePrice,
        BigDecimal currentPrice,
        BigDecimal totalInvested,
        BigDecimal currentValue,
        BigDecimal unrealizedGain,
        BigDecimal gainPercent,
        String currency,
        boolean isLiveQuote,
        LocalDate maturityDate,
        BigDecimal interestRatePercent
    ) {}
}
