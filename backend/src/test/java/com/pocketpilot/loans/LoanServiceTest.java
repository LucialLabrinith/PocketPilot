package com.pocketpilot.loans;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;

class LoanServiceTest {

    private LoanService loanService;

    @BeforeEach
    void setUp() {
        loanService = new LoanService();
    }

    @Test
    void testEmiCalculationWithReducingBalanceFormula() {
        // Principal: 1,000,000, Annual Rate: 10%, Tenure: 12 months
        BigDecimal principal = new BigDecimal("1000000.00");
        BigDecimal annualRate = new BigDecimal("10.00");
        int tenureMonths = 12;

        BigDecimal emi = loanService.calculateEmi(principal, annualRate, tenureMonths);

        assertNotNull(emi);
        // Approx 87,915.89
        assertTrue(emi.compareTo(new BigDecimal("87000.00")) > 0);
        assertTrue(emi.compareTo(new BigDecimal("89000.00")) < 0);
    }

    @Test
    void testLoanCreationAndAmortizationSchedule() {
        LoanService.LoanRecord loan = loanService.createLoan(
            "test_user",
            "State Bank of India",
            "CAR_LOAN",
            new BigDecimal("500000.00"),
            new BigDecimal("9.00"),
            36,
            "INR",
            LocalDate.now()
        );

        assertNotNull(loan);
        assertEquals(36, loan.schedule().size());
        assertEquals(1, loan.schedule().get(0).installmentNumber());
        assertEquals(36, loan.schedule().get(35).installmentNumber());
        // Final remaining balance should reach zero
        assertEquals(BigDecimal.ZERO, loan.schedule().get(35).remainingBalance());
    }
}
