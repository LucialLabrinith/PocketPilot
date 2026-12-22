package com.pocketpilot.controller;

import com.pocketpilot.budgets.BudgetService;
import com.pocketpilot.currency.CurrencyEngineService;
import com.pocketpilot.insurance.InsuranceService;
import com.pocketpilot.investments.InvestmentService;
import com.pocketpilot.loans.LoanService;
import com.pocketpilot.payments.*;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

/**
 * PocketPilot Global Unified REST API Controller (V1)
 * Conforms to Section 6 API Specification:
 * Consistent endpoints across all countries, supporting both Connected Mode and Manual Mode.
 */
@RestController
@RequestMapping("/api/v1")
@CrossOrigin(origins = "*")
public class GlobalFinancialApiController {

    private final CurrencyEngineService currencyEngine;
    private final PaymentService paymentService;
    private final LoanService loanService;
    private final InsuranceService insuranceService;
    private final InvestmentService investmentService;
    private final BudgetService budgetService;

    // In-memory demo store for accounts & transactions
    private final List<Map<String, Object>> accounts = new ArrayList<>();
    private final List<Map<String, Object>> transactions = new ArrayList<>();

    public GlobalFinancialApiController(
        CurrencyEngineService currencyEngine,
        PaymentService paymentService,
        LoanService loanService,
        InsuranceService insuranceService,
        InvestmentService investmentService,
        BudgetService budgetService
    ) {
        this.currencyEngine = currencyEngine;
        this.paymentService = paymentService;
        this.loanService = loanService;
        this.insuranceService = insuranceService;
        this.investmentService = investmentService;
        this.budgetService = budgetService;

        seedInitialDemoData();
    }

    private void seedInitialDemoData() {
        accounts.add(Map.of(
            "id", "acc_in_01",
            "countryCode", "IN",
            "accountName", "HDFC Savings Account",
            "accountType", "SAVINGS",
            "accountNumberMasked", "•••• 4821",
            "institutionName", "HDFC Bank Ltd.",
            "currency", "INR",
            "balance", new BigDecimal("100000.00"),
            "isConnectedMode", true
        ));

        accounts.add(Map.of(
            "id", "acc_us_01",
            "countryCode", "US",
            "accountName", "Chase Total Checking",
            "accountType", "CHECKING",
            "accountNumberMasked", "•••• 8912",
            "institutionName", "JPMorgan Chase",
            "currency", "USD",
            "balance", new BigDecimal("2000.00"),
            "isConnectedMode", true
        ));

        accounts.add(Map.of(
            "id", "acc_gb_01",
            "countryCode", "GB",
            "accountName", "Barclays Investment Holding",
            "accountType", "CHECKING",
            "accountNumberMasked", "•••• 1109",
            "institutionName", "Barclays Bank UK",
            "currency", "GBP",
            "balance", new BigDecimal("1500.00"),
            "isConnectedMode", false
        ));

        accounts.add(Map.of(
            "id", "acc_jp_01",
            "countryCode", "JP",
            "accountName", "MUFG Japanese Savings",
            "accountType", "SAVINGS",
            "accountNumberMasked", "•••• 7731",
            "institutionName", "Mitsubishi UFJ Financial Group",
            "currency", "JPY",
            "balance", new BigDecimal("300000.00"),
            "isConnectedMode", false
        ));
    }

    // 1. Auth endpoints
    @PostMapping("/auth/register")
    public ResponseEntity<?> register(@RequestBody Map<String, Object> payload) {
        return ResponseEntity.ok(Map.of(
            "success", true,
            "message", "Account registered in PocketPilot Global.",
            "data", Map.of("email", payload.get("email"), "verified", true)
        ));
    }

    @PostMapping("/auth/login")
    public ResponseEntity<?> login(@RequestBody Map<String, Object> payload) {
        return ResponseEntity.ok(Map.of(
            "success", true,
            "token", "pp_token_" + UUID.randomUUID().toString().replace("-", ""),
            "user", Map.of(
                "email", payload.getOrDefault("email", "divyaam2008@gmail.com"),
                "baseCurrency", "USD",
                "fullName", "Divyaam P"
            )
        ));
    }

    // 2. Financial Overview & Dashboard
    @GetMapping("/dashboard")
    public ResponseEntity<?> getDashboard(@RequestParam(defaultValue = "USD") String baseCurrency) {
        CurrencyEngineService.ConsolidatedNetWorth nw = calculateNetWorthInternal(baseCurrency);
        return ResponseEntity.ok(Map.of(
            "success", true,
            "baseCurrency", baseCurrency,
            "netWorth", nw.netWorth(),
            "totalAssets", nw.totalAssets(),
            "totalLiabilities", nw.totalLiabilities(),
            "liquidBalances", nw.liquidBalances(),
            "investmentsTotal", nw.investmentsTotal(),
            "accountsCount", accounts.size(),
            "ratesAppliedCount", nw.items().size(),
            "timestamp", Instant.now().toString()
        ));
    }

    // 3. Accounts
    @GetMapping("/accounts")
    public ResponseEntity<?> getAccounts() {
        return ResponseEntity.ok(Map.of("success", true, "data", accounts));
    }

    @PostMapping("/accounts/connect")
    public ResponseEntity<?> connectAccount(@RequestBody Map<String, Object> payload) {
        String id = "acc_" + UUID.randomUUID().toString().substring(0, 8);
        Map<String, Object> newAcc = new HashMap<>(payload);
        newAcc.put("id", id);
        newAcc.put("isConnectedMode", true);
        accounts.add(newAcc);
        return ResponseEntity.ok(Map.of("success", true, "message", "Bank account securely connected.", "data", newAcc));
    }

    // 4. Transactions
    @GetMapping("/transactions")
    public ResponseEntity<?> getTransactions() {
        return ResponseEntity.ok(Map.of("success", true, "data", transactions));
    }

    @PostMapping("/transactions")
    public ResponseEntity<?> addTransaction(@RequestBody Map<String, Object> payload) {
        BigDecimal amount = new BigDecimal(payload.get("amount").toString());
        String currency = payload.get("currency").toString();
        String baseCurrency = payload.getOrDefault("baseCurrency", "USD").toString();

        CurrencyEngineService.ConversionResult cr = currencyEngine.convert(amount, currency, baseCurrency);

        Map<String, Object> txn = new HashMap<>(payload);
        txn.put("id", "txn_" + UUID.randomUUID().toString().substring(0, 8));
        txn.put("baseAmount", cr.targetAmount());
        txn.put("baseCurrency", baseCurrency);
        txn.put("exchangeRate", cr.rate());
        txn.put("status", "CONFIRMED");
        txn.put("createdAt", Instant.now().toString());

        transactions.add(0, txn);
        return ResponseEntity.ok(Map.of("success", true, "data", txn));
    }

    // 5. Budgets
    @GetMapping("/budgets")
    public ResponseEntity<?> getBudgets(@RequestParam(defaultValue = "user_demo") String userId) {
        return ResponseEntity.ok(Map.of("success", true, "data", budgetService.getUserBudgets(userId)));
    }

    @PostMapping("/budgets")
    public ResponseEntity<?> createBudget(@RequestBody Map<String, Object> payload) {
        String month = payload.getOrDefault("month", "2026-11").toString();
        String currency = payload.getOrDefault("currency", "USD").toString();
        BigDecimal limit = new BigDecimal(payload.get("totalLimit").toString());
        return ResponseEntity.ok(Map.of("success", true, "data", budgetService.createBudget("user_demo", month, currency, limit, Collections.emptyList())));
    }

    // 6. Investments
    @GetMapping("/investments")
    public ResponseEntity<?> getInvestments(@RequestParam(defaultValue = "user_demo") String userId) {
        return ResponseEntity.ok(Map.of("success", true, "data", investmentService.getUserInvestments(userId)));
    }

    // 7. Payments
    @PostMapping("/payments/quote")
    public ResponseEntity<?> getPaymentQuote(@RequestBody PaymentRequest request) {
        PaymentQuote quote = paymentService.requestQuote(request);
        return ResponseEntity.ok(Map.of("success", true, "data", quote));
    }

    @PostMapping("/payments")
    public ResponseEntity<?> initiatePayment(@RequestBody PaymentRequest request) {
        PaymentResult result = paymentService.executePayment(request);
        return ResponseEntity.ok(Map.of("success", true, "data", result));
    }

    @GetMapping("/payments/{id}")
    public ResponseEntity<?> getPaymentStatus(@PathVariable String id) {
        PaymentService.PaymentOrderRecord order = paymentService.getOrder(id);
        if (order == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(Map.of("success", true, "data", order));
    }

    // 8. Loans & EMI
    @GetMapping("/loans")
    public ResponseEntity<?> getLoans(@RequestParam(defaultValue = "user_demo") String userId) {
        return ResponseEntity.ok(Map.of("success", true, "data", loanService.getUserLoans(userId)));
    }

    @GetMapping("/loans/{id}/schedule")
    public ResponseEntity<?> getLoanSchedule(@PathVariable String id) {
        LoanService.LoanRecord loan = loanService.getLoan(id);
        if (loan == null) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(Map.of("success", true, "loan", loan, "schedule", loan.schedule()));
    }

    // 9. Insurance
    @GetMapping("/insurance")
    public ResponseEntity<?> getInsurance(@RequestParam(defaultValue = "user_demo") String userId) {
        return ResponseEntity.ok(Map.of("success", true, "data", insuranceService.getUserPolicies(userId)));
    }

    // 10. Currencies & FX Rates
    @GetMapping("/currencies/rates")
    public ResponseEntity<?> getRates() {
        return ResponseEntity.ok(Map.of("success", true, "rates", currencyEngine.getAllRates(), "asOf", LocalDate.now().toString()));
    }

    // 11. Net Worth
    @GetMapping("/net-worth")
    public ResponseEntity<?> getNetWorth(@RequestParam(defaultValue = "USD") String baseCurrency) {
        return ResponseEntity.ok(Map.of("success", true, "data", calculateNetWorthInternal(baseCurrency)));
    }

    private CurrencyEngineService.ConsolidatedNetWorth calculateNetWorthInternal(String baseCurrency) {
        List<CurrencyEngineService.ValuedBalance> liquid = new ArrayList<>();
        for (Map<String, Object> acc : accounts) {
            liquid.add(new CurrencyEngineService.ValuedBalance(
                acc.get("accountName").toString(),
                new BigDecimal(acc.get("balance").toString()),
                acc.get("currency").toString()
            ));
        }

        List<CurrencyEngineService.ValuedBalance> investments = new ArrayList<>();
        for (InvestmentService.InvestmentRecord inv : investmentService.getUserInvestments("user_demo")) {
            investments.add(new CurrencyEngineService.ValuedBalance(
                inv.name(),
                inv.currentValue(),
                inv.currency()
            ));
        }

        List<CurrencyEngineService.ValuedBalance> loans = new ArrayList<>();
        for (LoanService.LoanRecord ln : loanService.getUserLoans("user_demo")) {
            loans.add(new CurrencyEngineService.ValuedBalance(
                ln.lenderName() + " (" + ln.loanType() + ")",
                ln.outstandingBalance(),
                ln.currency()
            ));
        }

        return currencyEngine.calculateNetWorth(baseCurrency, liquid, investments, Collections.emptyList(), loans);
    }
}
