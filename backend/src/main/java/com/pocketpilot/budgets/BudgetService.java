package com.pocketpilot.budgets;

import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * PocketPilot Budget and Automatic Categorization Engine.
 */
@Service
public class BudgetService {

    private final Map<String, BudgetRecord> budgetsStore = new ConcurrentHashMap<>();

    public BudgetService() {
        createBudget("user_demo", "2026-11", "USD", new BigDecimal("4500.00"), List.of(
            new CategoryLimit("Groceries", new BigDecimal("800.00"), new BigDecimal("320.00"), "#10b981"),
            new CategoryLimit("Housing & Utilities", new BigDecimal("1800.00"), new BigDecimal("1800.00"), "#3b82f6"),
            new CategoryLimit("Dining & Entertainment", new BigDecimal("500.00"), new BigDecimal("245.00"), "#f59e0b"),
            new CategoryLimit("Transportation", new BigDecimal("400.00"), new BigDecimal("120.00"), "#8b5cf6"),
            new CategoryLimit("Healthcare", new BigDecimal("300.00"), new BigDecimal("50.00"), "#ef4444")
        ));
    }

    public BudgetRecord createBudget(String userId, String month, String currency, BigDecimal limit, List<CategoryLimit> categories) {
        String id = "bgt_" + month + "_" + UUID.randomUUID().toString().substring(0, 6);
        BudgetRecord record = new BudgetRecord(id, userId, month, currency, limit, categories != null ? categories : new ArrayList<>());
        budgetsStore.put(id, record);
        return record;
    }

    public BudgetRecord getCurrentBudget(String userId, String month) {
        for (BudgetRecord b : budgetsStore.values()) {
            if ((userId != null && (userId.equals(b.userId()) || "user_demo".equals(b.userId()))) && month.equals(b.month())) {
                return b;
            }
        }
        // Return default structure if not found
        return new BudgetRecord("bgt_new", userId, month, "USD", new BigDecimal("4000.00"), new ArrayList<>());
    }

    public List<BudgetRecord> getUserBudgets(String userId) {
        List<BudgetRecord> list = new ArrayList<>();
        for (BudgetRecord b : budgetsStore.values()) {
            if (userId != null && (userId.equals(b.userId()) || "user_demo".equals(b.userId()))) {
                list.add(b);
            }
        }
        return list;
    }

    public record CategoryLimit(String categoryName, BigDecimal allocatedLimit, BigDecimal spentAmount, String colorCode) {}
    public record BudgetRecord(String id, String userId, String month, String currency, BigDecimal totalLimit, List<CategoryLimit> categories) {}
}
