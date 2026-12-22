package com.pocketpilot.currency;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class CurrencyEngineServiceTest {

    private CurrencyEngineService engine;

    @BeforeEach
    void setUp() {
        engine = new CurrencyEngineService();
    }

    @Test
    void testDirectExchangeRateAndDecimalConversion() {
        BigDecimal usdAmount = new BigDecimal("100.00");
        CurrencyEngineService.ConversionResult result = engine.convert(usdAmount, "USD", "INR");

        assertNotNull(result);
        assertEquals("USD", result.originalCurrency());
        assertEquals("INR", result.targetCurrency());
        // 100 USD * 84.15 = 8415.0000 INR
        assertEquals(new BigDecimal("8415.0000"), result.targetAmount());
        assertTrue(result.isConfirmed());
    }

    @Test
    void testSameCurrencyConversionReturnsOriginalAmount() {
        BigDecimal gbpAmount = new BigDecimal("250.50");
        CurrencyEngineService.ConversionResult result = engine.convert(gbpAmount, "GBP", "GBP");

        assertNotNull(result);
        assertEquals(new BigDecimal("250.5000"), result.targetAmount());
        assertEquals(new BigDecimal("1.0000000000"), result.rate());
    }

    @Test
    void testConsolidatedNetWorthAcrossFourCurrencies() {
        // Multi-country balances as illustrated in Section 3:
        // Indian bank balance: ₹100,000
        // US bank balance: $2,000
        // UK investment: £1,500
        // Japanese savings: ¥300,000
        List<CurrencyEngineService.ValuedBalance> liquidAccounts = List.of(
            new CurrencyEngineService.ValuedBalance("Indian Bank Balance", new BigDecimal("100000.00"), "INR"),
            new CurrencyEngineService.ValuedBalance("US Bank Balance", new BigDecimal("2000.00"), "USD"),
            new CurrencyEngineService.ValuedBalance("Japanese Savings", new BigDecimal("300000.00"), "JPY")
        );

        List<CurrencyEngineService.ValuedBalance> investments = List.of(
            new CurrencyEngineService.ValuedBalance("UK Investment Account", new BigDecimal("1500.00"), "GBP")
        );

        CurrencyEngineService.ConsolidatedNetWorth netWorthInUsd = engine.calculateNetWorth(
            "USD",
            liquidAccounts,
            investments,
            List.of(),
            List.of()
        );

        assertNotNull(netWorthInUsd);
        assertEquals("USD", netWorthInUsd.baseCurrency());
        assertTrue(netWorthInUsd.netWorth().compareTo(BigDecimal.ZERO) > 0);
        assertTrue(netWorthInUsd.totalAssets().compareTo(netWorthInUsd.liquidBalances()) > 0);
        assertEquals(4, netWorthInUsd.items().size());
    }
}
