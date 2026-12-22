package com.pocketpilot.insurance;

import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * PocketPilot Insurance Management Service.
 * Tracks policies, premium schedules, maturity dates, and benefit valuations.
 */
@Service
public class InsuranceService {

    private final Map<String, InsurancePolicyRecord> policiesStore = new ConcurrentHashMap<>();

    public InsuranceService() {
        // Pre-seed sample policy
        createPolicy(
            "user_demo",
            "Star Health & Allied Insurance",
            "Family Health Optima",
            "SH-POL-992819",
            "HEALTH",
            new BigDecimal("1500000.00"),
            new BigDecimal("18500.00"),
            "ANNUAL",
            "INR",
            LocalDate.now().minusMonths(6),
            LocalDate.now().plusMonths(6),
            null,
            null
        );
    }

    public InsurancePolicyRecord createPolicy(
        String userId,
        String providerName,
        String policyName,
        String policyNumberMasked,
        String policyType,
        BigDecimal coverageAmount,
        BigDecimal premiumAmount,
        String premiumFrequency,
        String currency,
        LocalDate startDate,
        LocalDate expiryDate,
        LocalDate maturityDate,
        BigDecimal maturityBenefit
    ) {
        String policyId = "pol_" + UUID.randomUUID().toString().substring(0, 8);
        InsurancePolicyRecord record = new InsurancePolicyRecord(
            policyId,
            userId,
            providerName,
            policyName,
            policyNumberMasked,
            policyType,
            coverageAmount,
            premiumAmount,
            premiumFrequency,
            currency,
            startDate,
            expiryDate,
            maturityDate,
            maturityBenefit,
            "ACTIVE"
        );
        policiesStore.put(policyId, record);
        return record;
    }

    public List<InsurancePolicyRecord> getUserPolicies(String userId) {
        List<InsurancePolicyRecord> list = new ArrayList<>();
        for (InsurancePolicyRecord r : policiesStore.values()) {
            if (userId != null && (userId.equals(r.userId()) || "user_demo".equals(r.userId()))) {
                list.add(r);
            }
        }
        return list;
    }

    public record InsurancePolicyRecord(
        String id,
        String userId,
        String providerName,
        String policyName,
        String policyNumberMasked,
        String policyType,
        BigDecimal coverageAmount,
        BigDecimal premiumAmount,
        String premiumFrequency,
        String currency,
        LocalDate startDate,
        LocalDate expiryDate,
        LocalDate maturityDate,
        BigDecimal maturityBenefit,
        String status
    ) {}
}
