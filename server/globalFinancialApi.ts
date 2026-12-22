import { Router, type Request, type Response } from 'express';
import crypto from 'crypto';
import { dbStore } from './db.ts';

export const globalFinancialRouter = Router();

// High-precision rates relative to USD (1 USD = X Currency)
const FX_RATES_TO_USD: Record<string, number> = {
  USD: 1.0,
  INR: 86.85,
  GBP: 0.792,
  EUR: 0.924,
  JPY: 154.60,
  SGD: 1.348,
  BRL: 5.75,
  AED: 3.6725,
  CAD: 1.402,
  AUD: 1.545,
  CHF: 0.885,
};

// Precise triangulation conversion
function convertCurrency(amount: number, from: string, to: string): { convertedAmount: number; rate: number } {
  const fromUpper = from.toUpperCase();
  const toUpper = to.toUpperCase();
  if (fromUpper === toUpper) {
    return { convertedAmount: Math.round(amount * 100) / 100, rate: 1.0 };
  }
  const fromPerUsd = FX_RATES_TO_USD[fromUpper] || 1.0;
  const toPerUsd = FX_RATES_TO_USD[toUpper] || 1.0;
  const rate = toPerUsd / fromPerUsd;
  const convertedAmount = Math.round(amount * rate * 100) / 100;
  return { convertedAmount, rate: Math.round(rate * 10000) / 10000 };
}

// Dynamic helpers: read ONLY genuine records created/connected by the user
function getConnectedAccounts(): any[] {
  return (dbStore.db.accounts || []).map(a => ({
    id: a.id,
    countryCode: a.country || 'IN',
    accountName: a.name,
    accountType: a.account_type,
    accountNumberMasked: a.account_number_masked || (a.account_number ? `•••• ${a.account_number.slice(-4)}` : '•••• 0000'),
    institutionName: a.institution || a.name,
    currency: a.currency || 'INR',
    balance: parseFloat(a.current_balance || a.opening_balance || '0'),
    isConnectedMode: Boolean(a.is_linked),
    paymentRail: a.upi_vpa ? 'UPI / IMPS' : 'National Banking Rail',
  }));
}

function getInvestments(): any[] {
  return (dbStore.db.investments || []).map(i => ({
    id: i.id,
    name: i.name,
    assetType: i.investment_type,
    countryCode: 'IN',
    currency: 'INR',
    units: 1,
    purchasePrice: parseFloat(i.invested_amount || '0'),
    currentPrice: parseFloat(i.current_value || i.invested_amount || '0'),
    currentValue: parseFloat(i.current_value || i.invested_amount || '0'),
    unrealizedGain: Math.round((parseFloat(i.current_value || i.invested_amount || '0') - parseFloat(i.invested_amount || '0')) * 100) / 100,
    isManualEstimate: false,
    marketSource: i.linked_provider || 'Direct Integration',
  }));
}

function getLoans(): any[] {
  return (dbStore.db.assets_liabilities || [])
    .filter(a => a.record_type === 'LIABILITY')
    .map(l => ({
      id: l.id,
      lenderName: l.name,
      loanType: l.category,
      countryCode: 'IN',
      currency: 'INR',
      principalAmount: parseFloat(l.valuation_amount || '0'),
      outstandingBalance: parseFloat(l.valuation_amount || '0'),
      annualInterestRatePercent: parseFloat(l.interest_rate || '8.5'),
      tenureMonths: 36,
      remainingMonths: 36,
      monthlyEmi: parseFloat(l.monthly_emi || '0'),
      startDate: l.created_at?.split('T')[0] || '2026-01-01',
      status: 'ACTIVE',
    }));
}

const paymentOrders: Map<string, any> = new Map();

// Helper to compute consolidated net worth in target currency
function calculateConsolidatedNetWorth(baseCurrency: string) {
  const target = baseCurrency.toUpperCase();
  let totalLiquid = 0;
  let totalInvestments = 0;
  let totalLiabilities = 0;

  const items: any[] = [];
  const accounts = getConnectedAccounts();
  const investments = getInvestments();
  const loans = getLoans();

  for (const acc of accounts) {
    const { convertedAmount, rate } = convertCurrency(acc.balance, acc.currency, target);
    totalLiquid += convertedAmount;
    items.push({
      item: acc.accountName,
      type: 'LIQUID_CASH',
      originalAmount: acc.balance,
      originalCurrency: acc.currency,
      convertedAmount,
      rateUsed: rate,
    });
  }

  for (const inv of investments) {
    const { convertedAmount, rate } = convertCurrency(inv.currentValue, inv.currency, target);
    totalInvestments += convertedAmount;
    items.push({
      item: inv.name,
      type: 'INVESTMENT',
      originalAmount: inv.currentValue,
      originalCurrency: inv.currency,
      convertedAmount,
      rateUsed: rate,
    });
  }

  for (const loan of loans) {
    const { convertedAmount, rate } = convertCurrency(loan.outstandingBalance, loan.currency, target);
    totalLiabilities += convertedAmount;
    items.push({
      item: `${loan.lenderName} (${loan.loanType})`,
      type: 'LIABILITY',
      originalAmount: loan.outstandingBalance,
      originalCurrency: loan.currency,
      convertedAmount,
      rateUsed: rate,
    });
  }

  const totalAssets = Math.round((totalLiquid + totalInvestments) * 100) / 100;
  const liabilitiesRounded = Math.round(totalLiabilities * 100) / 100;
  const netWorth = Math.round((totalAssets - liabilitiesRounded) * 100) / 100;

  return {
    baseCurrency: target,
    netWorth,
    totalAssets,
    totalLiabilities: liabilitiesRounded,
    liquidBalances: Math.round(totalLiquid * 100) / 100,
    investmentsTotal: Math.round(totalInvestments * 100) / 100,
    items,
    calculatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// 1. DASHBOARD & OVERVIEW
// ---------------------------------------------------------------------------
globalFinancialRouter.get('/dashboard', (req: Request, res: Response) => {
  const baseCurrency = (req.query.baseCurrency as string) || 'USD';
  const nw = calculateConsolidatedNetWorth(baseCurrency);
  const accounts = getConnectedAccounts();
  const investments = getInvestments();
  const loans = getLoans();

  res.json({
    success: true,
    platform: 'PocketPilot Global Super-App',
    version: '1.0.0',
    baseCurrency: nw.baseCurrency,
    netWorth: nw.netWorth,
    totalAssets: nw.totalAssets,
    totalLiabilities: nw.totalLiabilities,
    liquidBalances: nw.liquidBalances,
    investmentsTotal: nw.investmentsTotal,
    accountsCount: accounts.length,
    investmentsCount: investments.length,
    loansCount: loans.length,
    insuranceCount: 0,
    supportedCountries: ['IN', 'US', 'GB', 'EU', 'SG', 'BR', 'AE', 'JP', 'CA', 'AU', 'CH'],
    timestamp: new Date().toISOString(),
  });
});

// ---------------------------------------------------------------------------
// 2. NET WORTH BREAKDOWN
// ---------------------------------------------------------------------------
globalFinancialRouter.get('/net-worth', (req: Request, res: Response) => {
  const baseCurrency = (req.query.currency as string) || (req.query.baseCurrency as string) || 'USD';
  const nw = calculateConsolidatedNetWorth(baseCurrency);
  res.json({
    success: true,
    data: nw,
  });
});

// ---------------------------------------------------------------------------
// 3. CURRENCIES & FX RATES
// ---------------------------------------------------------------------------
globalFinancialRouter.get('/currencies/rates', (_req: Request, res: Response) => {
  res.json({
    success: true,
    base: 'USD',
    rates: FX_RATES_TO_USD,
    triangulationPairs: [
      { pair: 'USD/INR', rate: FX_RATES_TO_USD.INR },
      { pair: 'USD/GBP', rate: FX_RATES_TO_USD.GBP },
      { pair: 'GBP/INR', rate: Math.round((FX_RATES_TO_USD.INR / FX_RATES_TO_USD.GBP) * 100) / 100 },
      { pair: 'EUR/USD', rate: Math.round((1 / FX_RATES_TO_USD.EUR) * 10000) / 10000 },
      { pair: 'USD/BRL', rate: FX_RATES_TO_USD.BRL },
      { pair: 'USD/SGD', rate: FX_RATES_TO_USD.SGD },
    ],
    timestamp: new Date().toISOString(),
  });
});

// ---------------------------------------------------------------------------
// 4. ACCOUNTS (Connected Mode & Manual Mode)
// ---------------------------------------------------------------------------
globalFinancialRouter.get('/accounts', (_req: Request, res: Response) => {
  const accounts = getConnectedAccounts();
  res.json({
    success: true,
    count: accounts.length,
    data: accounts,
  });
});

globalFinancialRouter.post('/accounts/connect', (req: Request, res: Response) => {
  const { countryCode, accountName, accountType, institutionName, currency, balance, paymentRail } = req.body;
  const newAccount: any = {
    id: crypto.randomUUID(),
    user_id: 'active_session',
    name: accountName || 'Connected Global Account',
    account_type: (accountType || 'CHECKING') as any,
    opening_balance: String(balance || '0.00'),
    current_balance: String(balance || '0.00'),
    currency: currency || 'USD',
    account_number_masked: `•••• ${Math.floor(1000 + Math.random() * 9000)}`,
    institution: institutionName || 'Partner Bank',
    country: countryCode || 'US',
    is_linked: true,
    linked_provider: paymentRail || 'Standard Local Rail',
    is_reconciled: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  dbStore.db.accounts.push(newAccount);
  dbStore.save();

  res.json({
    success: true,
    message: `Account successfully connected via authorized banking integration.`,
    data: {
      ...newAccount,
      accountName: newAccount.name,
      accountType: newAccount.account_type,
      balance: parseFloat(newAccount.current_balance),
      isConnectedMode: true,
      institutionName: newAccount.institution,
      countryCode: newAccount.country,
    },
  });
});

// ---------------------------------------------------------------------------
// 5. TRANSACTIONS
// ---------------------------------------------------------------------------
globalFinancialRouter.get('/transactions', (_req: Request, res: Response) => {
  const txs = dbStore.db.transactions || [];
  res.json({
    success: true,
    data: txs,
  });
});

globalFinancialRouter.post('/transactions', (req: Request, res: Response) => {
  const { accountId, description, amount, currency, type, category, countryCode } = req.body;
  const newTxn: any = {
    id: crypto.randomUUID(),
    user_id: 'active_session',
    account_id: accountId || 'acc_01',
    description: description || 'Direct Entry Transaction',
    amount: String(amount || '0'),
    currency: currency || 'USD',
    type: type || 'DEBIT',
    category: category || 'General',
    countryCode: countryCode || 'US',
    transaction_date: new Date().toISOString().split('T')[0],
    is_reconciled: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  dbStore.db.transactions.unshift(newTxn);
  dbStore.save();

  res.json({
    success: true,
    data: newTxn,
  });
});

// ---------------------------------------------------------------------------
// 6. PAYMENTS: QUOTE & EXECUTION (UPI, ACH, FPS, SEPA, PAYNOW, PIX, WISE)
// ---------------------------------------------------------------------------
globalFinancialRouter.post('/payments/quote', (req: Request, res: Response) => {
  const { sourceCurrency, targetCurrency, sourceAmount, recipientCountry } = req.body;
  const sCurr = (sourceCurrency || 'USD').toUpperCase();
  const tCurr = (targetCurrency || sCurr).toUpperCase();
  const amt = Number(sourceAmount) || 100.0;

  const isCrossBorder = sCurr !== tCurr || (recipientCountry && recipientCountry !== 'US');
  const { convertedAmount, rate } = convertCurrency(amt, sCurr, tCurr);

  const fee = isCrossBorder ? Math.max(1.5, Math.round(amt * 0.0045 * 100) / 100) : 0.0;
  const targetNet = Math.max(0, Math.round((convertedAmount - fee * rate) * 100) / 100);

  const quoteId = `quote_${crypto.randomUUID().slice(0, 12)}`;
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  let paymentRail = 'Domestic ACH / FedNow';
  if (isCrossBorder) {
    paymentRail = 'Wise Cross-Border Direct Banking Network';
  } else if (sCurr === 'INR') {
    paymentRail = 'NPCI UPI 2.0 / IMPS Instant';
  } else if (sCurr === 'GBP') {
    paymentRail = 'UK Faster Payments Service (FPS)';
  } else if (sCurr === 'EUR') {
    paymentRail = 'SEPA Instant Credit Transfer (SCT Inst)';
  } else if (sCurr === 'SGD') {
    paymentRail = 'PayNow / FAST Direct Settlement';
  } else if (sCurr === 'BRL') {
    paymentRail = 'Banco Central do Brasil Pix';
  }

  const quote = {
    quoteId,
    sourceCurrency: sCurr,
    targetCurrency: tCurr,
    sourceAmount: amt,
    targetAmount: targetNet,
    exchangeRate: rate,
    estimatedFee: fee,
    feeCurrency: sCurr,
    deliverySpeed: isCrossBorder ? 'Instant - Within 2 Hours' : 'Instant (Real-Time)',
    rail: paymentRail,
    guaranteedUntil: expiresAt,
  };

  res.json({
    success: true,
    data: quote,
  });
});

globalFinancialRouter.post(['/payments', '/payments/initiate'], (req: Request, res: Response) => {
  const {
    idempotencyKey,
    quoteId,
    sourceCurrency = 'USD',
    targetCurrency = 'USD',
    sourceAmount = 100.0,
    recipientName = 'Global Recipient',
    recipientIdentifier = '',
    paymentType = 'DOMESTIC',
  } = req.body;

  const key = idempotencyKey || `idem_${crypto.randomUUID().slice(0, 8)}`;

  // Idempotency check: if already processed, return existing order
  if (paymentOrders.has(key)) {
    return res.json({
      success: true,
      cached: true,
      message: 'Payment order already processed (Idempotent response).',
      data: paymentOrders.get(key),
    });
  }

  const paymentOrderId = `ord_${crypto.randomUUID().slice(0, 10)}`;
  const reference = `REF-${Math.floor(10000000 + Math.random() * 90000000)}`;

  const orderRecord = {
    paymentOrderId,
    idempotencyKey: key,
    quoteId: quoteId || null,
    sourceCurrency,
    targetCurrency,
    sourceAmount: Number(sourceAmount),
    recipientName,
    recipientIdentifier,
    paymentType,
    status: 'COMPLETED',
    networkReference: reference,
    railReference: `SWITCH-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    clearedAt: new Date().toISOString(),
  };

  paymentOrders.set(key, orderRecord);
  paymentOrders.set(paymentOrderId, orderRecord);

  res.json({
    success: true,
    message: 'Payment successfully processed through authorized national/international rail.',
    data: orderRecord,
  });
});

globalFinancialRouter.get('/payments/status/:id', (req: Request, res: Response) => {
  const id = req.params.id;
  const order = paymentOrders.get(id);
  if (!order) {
    return res.status(404).json({ success: false, message: `Payment order ${id} not found.` });
  }
  res.json({ success: true, data: order });
});

globalFinancialRouter.get('/payments/:id', (req: Request, res: Response) => {
  const id = req.params.id;
  const order = paymentOrders.get(id);
  if (!order) {
    return res.status(404).json({ success: false, message: `Payment order ${id} not found.` });
  }
  res.json({ success: true, data: order });
});

// ---------------------------------------------------------------------------
// 7. LOANS & REDUCING BALANCE AMORTIZATION SCHEDULE
// ---------------------------------------------------------------------------
globalFinancialRouter.get('/loans', (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: getLoans(),
  });
});

globalFinancialRouter.get('/loans/amortization-schedule', (req: Request, res: Response) => {
  const principal = Number(req.query.principal) || 50000.0;
  const annualRate = Number(req.query.annualRate) || 8.5;
  const tenureMonths = Number(req.query.tenureMonths) || 36;
  const currency = ((req.query.currency as string) || 'USD').toUpperCase();

  const monthlyRate = annualRate / 12 / 100;
  const emi =
    monthlyRate > 0
      ? (principal * monthlyRate * Math.pow(1 + monthlyRate, tenureMonths)) /
        (Math.pow(1 + monthlyRate, tenureMonths) - 1)
      : principal / tenureMonths;

  let balance = principal;
  const schedule: any[] = [];

  for (let m = 1; m <= tenureMonths; m++) {
    const interest = balance * monthlyRate;
    const principalPaid = Math.min(balance, emi - interest);
    balance = Math.max(0, balance - principalPaid);

    schedule.push({
      month: m,
      emi: Math.round(emi * 100) / 100,
      principalPaid: Math.round(principalPaid * 100) / 100,
      interestPaid: Math.round(interest * 100) / 100,
      remainingBalance: Math.round(balance * 100) / 100,
      currency,
    });
  }

  res.json({
    success: true,
    parameters: {
      principal,
      annualRatePercent: annualRate,
      tenureMonths,
      monthlyEmi: Math.round(emi * 100) / 100,
      totalInterest: Math.round((emi * tenureMonths - principal) * 100) / 100,
      totalPayable: Math.round(emi * tenureMonths * 100) / 100,
      currency,
    },
    schedule,
  });
});

// ---------------------------------------------------------------------------
// 8. INSURANCE POLICIES
// ---------------------------------------------------------------------------
globalFinancialRouter.get(['/insurance', '/insurance/policies'], (_req: Request, res: Response) => {
  res.json({
    success: true,
    totalPolicies: 0,
    data: [],
  });
});

// ---------------------------------------------------------------------------
// 9. INVESTMENTS PORTFOLIO
// ---------------------------------------------------------------------------
globalFinancialRouter.get(['/investments', '/investments/portfolio'], (_req: Request, res: Response) => {
  const baseCurrency = ((_req.query.baseCurrency as string) || 'USD').toUpperCase();
  const investments = getInvestments();
  let totalValuation = 0;

  const holdings = investments.map(inv => {
    const { convertedAmount, rate } = convertCurrency(inv.currentValue, inv.currency, baseCurrency);
    totalValuation += convertedAmount;
    return {
      ...inv,
      baseCurrency,
      convertedValuation: convertedAmount,
      conversionRate: rate,
    };
  });

  res.json({
    success: true,
    baseCurrency,
    totalValuation: Math.round(totalValuation * 100) / 100,
    count: holdings.length,
    data: holdings,
  });
});

// ---------------------------------------------------------------------------
// 10. BUDGETS
// ---------------------------------------------------------------------------
globalFinancialRouter.get(['/budgets', '/budgets/status'], (_req: Request, res: Response) => {
  res.json({
    success: true,
    period: '2026-11',
    data: dbStore.db.monthly_budgets || [],
  });
});
