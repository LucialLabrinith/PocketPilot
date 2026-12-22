-- ============================================================================
-- POCKETPILOT GLOBAL — POSTGRESQL PRODUCTION SCHEMA MIGRATION V1
-- ============================================================================
-- Multi-country, multi-currency financial platform with local and international payments.
-- Strict decimal arithmetic (NUMERIC(24, 8) / NUMERIC(18, 4)) for financial amounts.
-- Original transaction integrity: amounts and currencies are immutable once confirmed.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. COUNTRIES & REGIONAL CONFIGURATION
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS countries (
    country_code VARCHAR(2) PRIMARY KEY,              -- ISO 3166-1 alpha-2 (e.g. IN, US, GB, SG, BR)
    country_name VARCHAR(100) NOT NULL,
    default_currency VARCHAR(3) NOT NULL,             -- ISO 4217 (e.g. INR, USD, GBP, SGD, BRL)
    region VARCHAR(50) NOT NULL,                      -- APAC, EMEA, NA, LATAM
    data_residency_region VARCHAR(50) NOT NULL,       -- Primary data residency cluster (e.g. eu-west, ap-south)
    banking_framework VARCHAR(50) NOT NULL,           -- e.g. OpenBanking-UK, RBI-AA, US-FDX, Pix-BCB
    domestic_payment_rail VARCHAR(50) NOT NULL,       -- UPI, FasterPayments, ACH/FedNow, SEPA-Instant, PayNow, Pix
    is_supported BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 2. CURRENCIES (ISO 4217)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS currencies (
    currency_code VARCHAR(3) PRIMARY KEY,             -- ISO 4217 (USD, INR, EUR, GBP, JPY, SGD, etc.)
    currency_name VARCHAR(60) NOT NULL,
    symbol VARCHAR(10) NOT NULL,                      -- $, ₹, €, £, ¥, S$
    decimal_places SMALLINT DEFAULT 2,                -- 2 for USD/INR, 0 for JPY, 3 for BHD
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 3. USERS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255),
    full_name VARCHAR(150) NOT NULL,
    phone_number VARCHAR(30),
    is_verified BOOLEAN DEFAULT FALSE,
    mfa_enabled BOOLEAN DEFAULT FALSE,
    mfa_secret VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 4. USER PREFERENCES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS user_preferences (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    base_currency VARCHAR(3) NOT NULL REFERENCES currencies(currency_code) DEFAULT 'USD',
    locale VARCHAR(20) DEFAULT 'en_US',
    timezone VARCHAR(50) DEFAULT 'UTC',
    theme VARCHAR(20) DEFAULT 'dark',
    privacy_mode BOOLEAN DEFAULT FALSE,
    realtime_email_alerts BOOLEAN DEFAULT TRUE,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 5. USER RESIDENCIES & COMPLIANCE REGIMES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS user_residencies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    country_code VARCHAR(2) NOT NULL REFERENCES countries(country_code),
    tax_identifier_masked VARCHAR(50),
    is_primary BOOLEAN DEFAULT TRUE,
    verified_at TIMESTAMPTZ,
    applicable_privacy_law VARCHAR(50) DEFAULT 'GDPR', -- GDPR, DPDP-India, CCPA, etc.
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 6. HISTORICAL & CURRENT EXCHANGE RATES (Multi-Currency Engine)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS exchange_rates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    from_currency VARCHAR(3) NOT NULL REFERENCES currencies(currency_code),
    to_currency VARCHAR(3) NOT NULL REFERENCES currencies(currency_code),
    rate NUMERIC(24, 10) NOT NULL,                    -- Decimal rate (e.g. 1 USD = 84.1500000000 INR)
    rate_date DATE NOT NULL,
    source VARCHAR(50) DEFAULT 'ECB_CENTRAL_BANK',     -- ECB, RBI, FED, FOREX_PROV
    is_confirmed BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_rate_pair_date UNIQUE (from_currency, to_currency, rate_date)
);

-- ----------------------------------------------------------------------------
-- 7. FINANCIAL ACCOUNTS (Bank accounts, Wallets, Cards across countries)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS financial_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    country_code VARCHAR(2) NOT NULL REFERENCES countries(country_code),
    account_name VARCHAR(100) NOT NULL,               -- e.g. "HDFC Salary Account", "Chase Premier Checking"
    account_type VARCHAR(40) NOT NULL,               -- CHECKING, SAVINGS, WALLET, CREDIT_CARD, CASH
    account_number_masked VARCHAR(50) NOT NULL,
    institution_name VARCHAR(100) NOT NULL,
    routing_identifier VARCHAR(50),                   -- IFSC, Routing Number, Sort Code, IBAN, BIC
    currency VARCHAR(3) NOT NULL REFERENCES currencies(currency_code),
    balance NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
    is_connected_mode BOOLEAN DEFAULT FALSE,          -- Connected (API) or Manual mode
    provider_connection_id UUID,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 8. TRANSACTIONS (Original Immutable Records + Base Currency Valuation)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    account_id UUID REFERENCES financial_accounts(id) ON DELETE SET NULL,
    amount NUMERIC(18, 4) NOT NULL,                  -- Original Transaction Amount
    currency VARCHAR(3) NOT NULL REFERENCES currencies(currency_code), -- Original Currency (IMMUTABLE)
    base_currency VARCHAR(3) NOT NULL REFERENCES currencies(currency_code), -- User's Base Currency at time
    base_amount NUMERIC(18, 4) NOT NULL,             -- Converted Amount in Base Currency
    exchange_rate NUMERIC(24, 10) NOT NULL,           -- FX Rate applied at transaction timestamp
    category VARCHAR(60) NOT NULL,
    transaction_type VARCHAR(20) NOT NULL,           -- EXPENSE, INCOME, TRANSFER
    status VARCHAR(30) NOT NULL DEFAULT 'CONFIRMED', -- CONFIRMED, PENDING, REVERSED, FAILED
    source VARCHAR(40) NOT NULL DEFAULT 'MANUAL',    -- BANK_SYNC, MANUAL, UPI_PAY, WIRE, CARD
    external_txn_id VARCHAR(150),
    description VARCHAR(255) NOT NULL,
    transaction_date TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_external_provider_txn UNIQUE (user_id, external_txn_id)
);

-- ----------------------------------------------------------------------------
-- 9. BUDGETS & BUDGET CATEGORIES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS budgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    budget_month VARCHAR(7) NOT NULL,                 -- YYYY-MM
    currency VARCHAR(3) NOT NULL REFERENCES currencies(currency_code),
    total_budget_limit NUMERIC(18, 4) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_user_budget_month UNIQUE (user_id, budget_month)
);

CREATE TABLE IF NOT EXISTS budget_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    budget_id UUID NOT NULL REFERENCES budgets(id) ON DELETE CASCADE,
    category_name VARCHAR(60) NOT NULL,
    allocated_limit NUMERIC(18, 4) NOT NULL,
    spent_amount NUMERIC(18, 4) DEFAULT 0.0000,
    color_code VARCHAR(15) DEFAULT '#0284c7'
);

-- ----------------------------------------------------------------------------
-- 10. SAVINGS GOALS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS savings_goals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(120) NOT NULL,
    target_amount NUMERIC(18, 4) NOT NULL,
    current_amount NUMERIC(18, 4) DEFAULT 0.0000,
    currency VARCHAR(3) NOT NULL REFERENCES currencies(currency_code),
    target_date DATE,
    category VARCHAR(50) DEFAULT 'GENERAL',
    status VARCHAR(30) DEFAULT 'IN_PROGRESS',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 11. INVESTMENT ACCOUNTS & INVESTMENTS (Multi-market Stocks, FDs, RDs, IPOs, Bonds)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS investment_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    broker_name VARCHAR(100) NOT NULL,               -- e.g. Zerodha, Interactive Brokers, Robinhood, Vanguard
    country_code VARCHAR(2) NOT NULL REFERENCES countries(country_code),
    currency VARCHAR(3) NOT NULL REFERENCES currencies(currency_code),
    account_number_masked VARCHAR(50),
    is_connected_mode BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS investments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    account_id UUID REFERENCES investment_accounts(id) ON DELETE SET NULL,
    asset_type VARCHAR(40) NOT NULL,                 -- STOCKS, MUTUAL_FUNDS, FIXED_DEPOSIT, RECURRING_DEPOSIT, BONDS, CRYPTO, REAL_ESTATE
    symbol VARCHAR(30),                              -- e.g. AAPL, RELIANCE, VTI
    name VARCHAR(150) NOT NULL,
    quantity NUMERIC(18, 6) NOT NULL DEFAULT 1.000000,
    purchase_price NUMERIC(18, 4) NOT NULL,
    current_price NUMERIC(18, 4) NOT NULL,
    currency VARCHAR(3) NOT NULL REFERENCES currencies(currency_code),
    is_live_quote BOOLEAN DEFAULT FALSE,             -- Distinguishes live market price from manual estimates
    maturity_date DATE,                              -- For FDs, RDs, Bonds
    interest_rate_percent NUMERIC(8, 4),             -- For FDs, RDs, Bonds
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS investment_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    investment_id UUID NOT NULL REFERENCES investments(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_type VARCHAR(40) NOT NULL,                 -- PURCHASE, DIVIDEND, INTEREST, REDEMPTION, MATURITY
    amount NUMERIC(18, 4) NOT NULL,
    currency VARCHAR(3) NOT NULL REFERENCES currencies(currency_code),
    event_date DATE NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 12. INSURANCE POLICIES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS insurance_policies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider_name VARCHAR(100) NOT NULL,
    policy_name VARCHAR(120) NOT NULL,
    policy_number_masked VARCHAR(60) NOT NULL,
    policy_type VARCHAR(40) NOT NULL,                -- HEALTH, LIFE, TERM, VEHICLE, HOME, TRAVEL
    coverage_amount NUMERIC(18, 4) NOT NULL,
    premium_amount NUMERIC(18, 4) NOT NULL,
    premium_frequency VARCHAR(20) DEFAULT 'ANNUAL',  -- MONTHLY, QUARTERLY, ANNUAL
    currency VARCHAR(3) NOT NULL REFERENCES currencies(currency_code),
    start_date DATE NOT NULL,
    expiry_date DATE NOT NULL,
    maturity_date DATE,
    maturity_benefit NUMERIC(18, 4),
    status VARCHAR(30) DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 13. LOANS & EMI SCHEDULE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS loans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lender_name VARCHAR(100) NOT NULL,
    loan_type VARCHAR(40) NOT NULL,                  -- HOME_LOAN, AUTO_LOAN, PERSONAL, EDUCATION, MORTGAGE
    principal_amount NUMERIC(18, 4) NOT NULL,
    outstanding_balance NUMERIC(18, 4) NOT NULL,
    interest_rate_percent NUMERIC(8, 4) NOT NULL,
    interest_type VARCHAR(20) DEFAULT 'REDUCING',    -- REDUCING, FLAT
    tenure_months INT NOT NULL,
    emi_amount NUMERIC(18, 4) NOT NULL,
    currency VARCHAR(3) NOT NULL REFERENCES currencies(currency_code),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status VARCHAR(30) DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS emi_schedule (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loan_id UUID NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
    installment_number INT NOT NULL,
    due_date DATE NOT NULL,
    principal_component NUMERIC(18, 4) NOT NULL,
    interest_component NUMERIC(18, 4) NOT NULL,
    total_emi NUMERIC(18, 4) NOT NULL,
    remaining_balance NUMERIC(18, 4) NOT NULL,
    paid_date DATE,
    status VARCHAR(20) DEFAULT 'PENDING',            -- PENDING, PAID, OVERDUE
    CONSTRAINT uq_loan_installment UNIQUE (loan_id, installment_number)
);

-- ----------------------------------------------------------------------------
-- 14. PAYMENT ORDERS (Domestic & International Payment Engine)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payment_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    order_type VARCHAR(30) NOT NULL,                 -- DOMESTIC, CROSS_BORDER
    source_country VARCHAR(2) NOT NULL REFERENCES countries(country_code),
    destination_country VARCHAR(2) NOT NULL REFERENCES countries(country_code),
    source_currency VARCHAR(3) NOT NULL REFERENCES currencies(currency_code),
    destination_currency VARCHAR(3) NOT NULL REFERENCES currencies(currency_code),
    send_amount NUMERIC(18, 4) NOT NULL,
    receive_amount NUMERIC(18, 4) NOT NULL,
    exchange_rate NUMERIC(24, 10) NOT NULL,
    transfer_fee NUMERIC(18, 4) DEFAULT 0.0000,
    quote_expires_at TIMESTAMPTZ NOT NULL,
    sender_account_id UUID REFERENCES financial_accounts(id),
    recipient_identifier VARCHAR(150) NOT NULL,       -- UPI ID, IBAN, Account #, PayNow #, Pix key
    recipient_name VARCHAR(150) NOT NULL,
    provider_name VARCHAR(80) NOT NULL,              -- UPI_NPCI, ACH, SEPA, WISE_GLOBAL
    provider_reference VARCHAR(150),
    status VARCHAR(30) NOT NULL DEFAULT 'CREATED',   -- CREATED -> QUOTED -> AUTHORISED -> PROCESSING -> COMPLETED (or FAILED, REVERSED)
    idempotency_key VARCHAR(120) NOT NULL UNIQUE,
    regulatory_purpose_code VARCHAR(40),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ
);

-- ----------------------------------------------------------------------------
-- 15. PROVIDER CONNECTIONS & CONSENTS (Authorised Open Banking / Aggregators)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS provider_connections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider_name VARCHAR(80) NOT NULL,              -- e.g. Plaid, Yapily, Setu-AA, SaltEdge
    country_code VARCHAR(2) NOT NULL REFERENCES countries(country_code),
    connection_status VARCHAR(30) DEFAULT 'ACTIVE',  -- ACTIVE, REVOKED, EXPIRED, REQUIRES_REAUTH
    external_connection_id VARCHAR(150),
    token_encrypted TEXT,
    expires_at TIMESTAMPTZ,
    last_synced_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS consents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider_connection_id UUID REFERENCES provider_connections(id) ON DELETE CASCADE,
    consent_handle VARCHAR(150) NOT NULL,
    scopes TEXT NOT NULL,                             -- e.g. ACCOUNTS_READ, TRANSACTIONS_READ, BALANCE_READ
    valid_from TIMESTAMPTZ NOT NULL,
    valid_until TIMESTAMPTZ NOT NULL,
    is_revoked BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- 16. IMMUTABLE FINANCIAL & SECURITY AUDIT LOGS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(60) NOT NULL,                     -- LOGIN, PAYMENT_INITIATED, EXPORT_DATA, CONSENT_GRANTED
    entity_type VARCHAR(40) NOT NULL,
    entity_id VARCHAR(100),
    ip_address VARCHAR(50),
    user_agent VARCHAR(255),
    details JSONB,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- INDEXES FOR SCALE & SPEED
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_txn_user_date ON transactions(user_id, transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_txn_account ON transactions(account_id);
CREATE INDEX IF NOT EXISTS idx_rates_pair_date ON exchange_rates(from_currency, to_currency, rate_date DESC);
CREATE INDEX IF NOT EXISTS idx_accounts_user ON financial_accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_investments_user ON investments(user_id);
CREATE INDEX IF NOT EXISTS idx_loans_user ON loans(user_id);
CREATE INDEX IF NOT EXISTS idx_payment_orders_user ON payment_orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_user_date ON audit_logs(user_id, created_at DESC);
