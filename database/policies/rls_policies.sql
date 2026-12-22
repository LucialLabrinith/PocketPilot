-- ============================================================================
-- POCKETPILOT GLOBAL — ROW-LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
-- Strict user-level tenant isolation: a user can only access their own
-- accounts, transactions, investments, loans, budgets, and payment orders.
-- System lookups (countries, currencies, exchange_rates) are readable by all authenticated sessions.
-- ============================================================================

-- Enable Row-Level Security on all user-sensitive tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_residencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE budget_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE savings_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE investment_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE investments ENABLE ROW LEVEL SECURITY;
ALTER TABLE investment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE insurance_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE emi_schedule ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE provider_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 1. USERS & PREFERENCES POLICIES
-- ----------------------------------------------------------------------------
CREATE POLICY user_isolation_users ON users
    FOR ALL
    USING (id = NULLIF(current_setting('app.current_user_id', true), '')::UUID)
    WITH CHECK (id = NULLIF(current_setting('app.current_user_id', true), '')::UUID);

CREATE POLICY user_isolation_preferences ON user_preferences
    FOR ALL
    USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID);

CREATE POLICY user_isolation_residencies ON user_residencies
    FOR ALL
    USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID);

-- ----------------------------------------------------------------------------
-- 2. FINANCIAL ACCOUNTS & TRANSACTIONS POLICIES
-- ----------------------------------------------------------------------------
CREATE POLICY user_isolation_accounts ON financial_accounts
    FOR ALL
    USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID);

CREATE POLICY user_isolation_transactions ON transactions
    FOR ALL
    USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID);

-- ----------------------------------------------------------------------------
-- 3. BUDGETS & SAVINGS GOALS POLICIES
-- ----------------------------------------------------------------------------
CREATE POLICY user_isolation_budgets ON budgets
    FOR ALL
    USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID);

CREATE POLICY user_isolation_budget_categories ON budget_categories
    FOR ALL
    USING (budget_id IN (SELECT id FROM budgets WHERE user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID));

CREATE POLICY user_isolation_goals ON savings_goals
    FOR ALL
    USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID);

-- ----------------------------------------------------------------------------
-- 4. INVESTMENTS & INSURANCE POLICIES
-- ----------------------------------------------------------------------------
CREATE POLICY user_isolation_investment_accounts ON investment_accounts
    FOR ALL
    USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID);

CREATE POLICY user_isolation_investments ON investments
    FOR ALL
    USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID);

CREATE POLICY user_isolation_investment_events ON investment_events
    FOR ALL
    USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID);

CREATE POLICY user_isolation_insurance ON insurance_policies
    FOR ALL
    USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID);

-- ----------------------------------------------------------------------------
-- 5. LOANS & EMI POLICIES
-- ----------------------------------------------------------------------------
CREATE POLICY user_isolation_loans ON loans
    FOR ALL
    USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID);

CREATE POLICY user_isolation_emi ON emi_schedule
    FOR ALL
    USING (loan_id IN (SELECT id FROM loans WHERE user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID));

-- ----------------------------------------------------------------------------
-- 6. PAYMENT ORDERS & AUDIT POLICIES
-- ----------------------------------------------------------------------------
CREATE POLICY user_isolation_payments ON payment_orders
    FOR ALL
    USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID);

CREATE POLICY user_isolation_consents ON consents
    FOR ALL
    USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID)
    WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID);

CREATE POLICY user_isolation_audit ON audit_logs
    FOR SELECT
    USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::UUID);
