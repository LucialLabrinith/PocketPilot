package com.pocketpilot.loans;

import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * PocketPilot Loan and EMI Service.
 * Implements precise reducing-balance amortization schedules using BigDecimal math.
 * Generates monthly installment breakdowns and tracks ongoing repayments.
 */
@Service
public class LoanService {

    private static final MathContext MC = new MathContext(16, RoundingMode.HALF_UP);
    private final Map<String, LoanRecord> loansStore = new ConcurrentHashMap<>();

    public LoanService() {
        // Pre-seed sample loan for demonstration
        createLoan(
            "user_demo",
            "HDFC Bank",
            "HOME_LOAN",
            new BigDecimal("3500000.00"),
            new BigDecimal("8.50"),
            240,
            "INR",
            LocalDate.now().minusMonths(12)
        );
    }

    /**
     * Calculates Equated Monthly Installment (EMI) using reducing balance formula:
     * EMI = [P x R x (1+R)^N] / [(1+R)^N - 1]
     */
    public BigDecimal calculateEmi(BigDecimal principal, BigDecimal annualRatePercent, int tenureMonths) {
        if (principal == null || annualRatePercent == null || tenureMonths <= 0) {
            return BigDecimal.ZERO;
        }

        // Monthly interest rate R = (annualRate / 12) / 100
        BigDecimal monthlyRate = annualRatePercent.divide(new BigDecimal("1200"), 10, RoundingMode.HALF_UP);

        if (monthlyRate.compareTo(BigDecimal.ZERO) == 0) {
            return principal.divide(BigDecimal.valueOf(tenureMonths), 2, RoundingMode.HALF_UP);
        }

        // (1 + R)^N
        BigDecimal onePlusRPowN = (BigDecimal.ONE.add(monthlyRate)).pow(tenureMonths, MC);

        // Numerator: P * R * (1+R)^N
        BigDecimal numerator = principal.multiply(monthlyRate, MC).multiply(onePlusRPowN, MC);

        // Denominator: (1+R)^N - 1
        BigDecimal denominator = onePlusRPowN.subtract(BigDecimal.ONE, MC);

        return numerator.divide(denominator, 2, RoundingMode.HALF_UP);
    }

    /**
     * Creates a new Loan with its full schedule
     */
    public LoanRecord createLoan(
        String userId,
        String lenderName,
        String loanType,
        BigDecimal principal,
        BigDecimal annualRatePercent,
        int tenureMonths,
        String currency,
        LocalDate startDate
    ) {
        String loanId = "loan_" + UUID.randomUUID().toString().substring(0, 8);
        BigDecimal emi = calculateEmi(principal, annualRatePercent, tenureMonths);

        List<EmiInstallment> schedule = generateAmortizationSchedule(principal, annualRatePercent, tenureMonths, emi, startDate);

        LoanRecord record = new LoanRecord(
            loanId,
            userId,
            lenderName,
            loanType,
            principal,
            principal, // outstanding initially
            annualRatePercent,
            tenureMonths,
            emi,
            currency,
            startDate,
            startDate.plusMonths(tenureMonths),
            "ACTIVE",
            schedule
        );

        loansStore.put(loanId, record);
        return record;
    }

    private List<EmiInstallment> generateAmortizationSchedule(
        BigDecimal principal,
        BigDecimal annualRatePercent,
        int tenureMonths,
        BigDecimal emi,
        LocalDate startDate
    ) {
        List<EmiInstallment> installments = new ArrayList<>();
        BigDecimal currentBalance = principal;
        BigDecimal monthlyRate = annualRatePercent.divide(new BigDecimal("1200"), 10, RoundingMode.HALF_UP);

        for (int i = 1; i <= tenureMonths; i++) {
            BigDecimal interestComp = currentBalance.multiply(monthlyRate).setScale(2, RoundingMode.HALF_UP);
            BigDecimal principalComp = emi.subtract(interestComp);

            if (principalComp.compareTo(currentBalance) > 0 || i == tenureMonths) {
                principalComp = currentBalance;
                currentBalance = BigDecimal.ZERO;
            } else {
                currentBalance = currentBalance.subtract(principalComp);
            }

            LocalDate dueDate = startDate.plusMonths(i);
            boolean isPast = dueDate.isBefore(LocalDate.now());

            installments.add(new EmiInstallment(
                i,
                dueDate,
                principalComp,
                interestComp,
                principalComp.add(interestComp),
                currentBalance,
                isPast ? "PAID" : "PENDING",
                isPast ? dueDate : null
            ));

            if (currentBalance.compareTo(BigDecimal.ZERO) == 0) break;
        }

        return installments;
    }

    public List<LoanRecord> getUserLoans(String userId) {
        List<LoanRecord> list = new ArrayList<>();
        for (LoanRecord r : loansStore.values()) {
            if (userId != null && (userId.equals(r.userId()) || "user_demo".equals(r.userId()))) {
                list.add(r);
            }
        }
        return list;
    }

    public LoanRecord getLoan(String loanId) {
        return loansStore.get(loanId);
    }

    public record EmiInstallment(
        int installmentNumber,
        LocalDate dueDate,
        BigDecimal principalComponent,
        BigDecimal interestComponent,
        BigDecimal totalEmi,
        BigDecimal remainingBalance,
        String status,
        LocalDate paidDate
    ) {}

    public record LoanRecord(
        String id,
        String userId,
        String lenderName,
        String loanType,
        BigDecimal principalAmount,
        BigDecimal outstandingBalance,
        BigDecimal interestRatePercent,
        int tenureMonths,
        BigDecimal emiAmount,
        String currency,
        LocalDate startDate,
        LocalDate endDate,
        String status,
        List<EmiInstallment> schedule
    ) {}
}
