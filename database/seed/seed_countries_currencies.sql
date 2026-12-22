-- ============================================================================
-- POCKETPILOT GLOBAL — SEED DATA: COUNTRIES, CURRENCIES & FX RATES
-- ============================================================================

-- 1. Currencies (ISO 4217)
INSERT INTO currencies (currency_code, currency_name, symbol, decimal_places) VALUES
('USD', 'United States Dollar', '$', 2),
('INR', 'Indian Rupee', '₹', 2),
('GBP', 'British Pound Sterling', '£', 2),
('EUR', 'Euro', '€', 2),
('SGD', 'Singapore Dollar', 'S$', 2),
('JPY', 'Japanese Yen', '¥', 0),
('BRL', 'Brazilian Real', 'R$', 2),
('AED', 'United Arab Emirates Dirham', 'AED', 2),
('CAD', 'Canadian Dollar', 'CA$', 2),
('AUD', 'Australian Dollar', 'A$', 2),
('CHF', 'Swiss Franc', 'CHF', 2)
ON CONFLICT (currency_code) DO NOTHING;

-- 2. Countries (ISO 3166-1 alpha-2)
INSERT INTO countries (country_code, country_name, default_currency, region, data_residency_region, banking_framework, domestic_payment_rail, is_supported) VALUES
('IN', 'India', 'INR', 'APAC', 'ap-south-1', 'RBI-AccountAggregator', 'UPI', TRUE),
('US', 'United States', 'USD', 'NA', 'us-east-1', 'US-FDX-OpenBanking', 'ACH_FedNow', TRUE),
('GB', 'United Kingdom', 'GBP', 'EMEA', 'eu-west-2', 'OpenBanking-UK', 'FasterPayments', TRUE),
('DE', 'Germany', 'EUR', 'EMEA', 'eu-central-1', 'PSD2-BerlinGroup', 'SEPA_Instant', TRUE),
('FR', 'France', 'EUR', 'EMEA', 'eu-west-3', 'PSD2-BerlinGroup', 'SEPA_Instant', TRUE),
('SG', 'Singapore', 'SGD', 'APAC', 'ap-southeast-1', 'MAS-APIX', 'PayNow', TRUE),
('BR', 'Brazil', 'BRL', 'LATAM', 'sa-east-1', 'OpenFinance-BCB', 'Pix', TRUE),
('JP', 'Japan', 'JPY', 'APAC', 'ap-northeast-1', 'Zengin-System', 'Zengin', TRUE),
('AE', 'United Arab Emirates', 'AED', 'EMEA', 'me-central-1', 'CBUAE-OpenFinance', 'Aani', TRUE),
('CA', 'Canada', 'CAD', 'NA', 'ca-central-1', 'Payments-Canada', 'Interac', TRUE),
('AU', 'Australia', 'AUD', 'APAC', 'ap-southeast-2', 'CDR-OpenBanking', 'NPP', TRUE)
ON CONFLICT (country_code) DO NOTHING;

-- 3. Inter-Bank Baseline Exchange Rates
INSERT INTO exchange_rates (from_currency, to_currency, rate, rate_date, source, is_confirmed) VALUES
('USD', 'INR', 84.1500000000, CURRENT_DATE, 'CENTRAL_BANK_FIXING', TRUE),
('INR', 'USD', 0.0118835413, CURRENT_DATE, 'CENTRAL_BANK_FIXING', TRUE),
('USD', 'GBP', 0.7712000000, CURRENT_DATE, 'CENTRAL_BANK_FIXING', TRUE),
('GBP', 'USD', 1.2966804979, CURRENT_DATE, 'CENTRAL_BANK_FIXING', TRUE),
('USD', 'EUR', 0.9230000000, CURRENT_DATE, 'CENTRAL_BANK_FIXING', TRUE),
('EUR', 'USD', 1.0834236186, CURRENT_DATE, 'CENTRAL_BANK_FIXING', TRUE),
('USD', 'SGD', 1.3210000000, CURRENT_DATE, 'CENTRAL_BANK_FIXING', TRUE),
('SGD', 'USD', 0.7570022710, CURRENT_DATE, 'CENTRAL_BANK_FIXING', TRUE),
('USD', 'JPY', 152.3500000000, CURRENT_DATE, 'CENTRAL_BANK_FIXING', TRUE),
('JPY', 'USD', 0.0065638333, CURRENT_DATE, 'CENTRAL_BANK_FIXING', TRUE),
('USD', 'BRL', 5.7600000000, CURRENT_DATE, 'CENTRAL_BANK_FIXING', TRUE),
('BRL', 'USD', 0.1736111111, CURRENT_DATE, 'CENTRAL_BANK_FIXING', TRUE),
('GBP', 'INR', 109.1156000000, CURRENT_DATE, 'CENTRAL_BANK_FIXING', TRUE),
('EUR', 'INR', 91.1700000000, CURRENT_DATE, 'CENTRAL_BANK_FIXING', TRUE),
('SGD', 'INR', 63.7017000000, CURRENT_DATE, 'CENTRAL_BANK_FIXING', TRUE)
ON CONFLICT (from_currency, to_currency, rate_date) DO UPDATE SET rate = EXCLUDED.rate;
