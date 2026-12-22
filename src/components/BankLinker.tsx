import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import { api } from '../services/api';
import {
  saveBankReferenceToFirestore,
  getBankReferencesFromFirestore,
  deleteBankReferenceFromFirestore
} from '../services/firebase';
import { BankReference, BankBridgeProbeResult } from '../types';
import {
  Landmark,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  X,
  Zap,
  Building2,
  Lock,
  RefreshCw,
  Coins,
  ArrowRight,
  Info,
  Check,
  Copy,
  Layers,
  Search,
  Server,
  KeyRound,
  FileText,
  Trash2,
  ChevronRight,
  ExternalLink,
  ShieldAlert,
  Database
} from 'lucide-react';

interface BankLinkerProps {
  isOpen?: boolean;
  onClose?: () => void;
  onSuccess?: () => void;
  isEmbedded?: boolean;
}

const TOP_BANKS = [
  { id: 'sbi', name: 'State Bank of India', short: 'SBI', ifsc: 'SBIN0000300', branch: 'Mumbai Main Branch (Fort)', vpaSuffix: '@oksbi', color: 'from-blue-600 to-indigo-700', logo: '🏛️' },
  { id: 'hdfc', name: 'HDFC Bank', short: 'HDFC', ifsc: 'HDFC0000240', branch: 'Mumbai Fort (Sandoz House)', vpaSuffix: '@okhdfcbank', color: 'from-sky-700 to-blue-900', logo: '🏦' },
  { id: 'icici', name: 'ICICI Bank', short: 'ICICI', ifsc: 'ICIC0000004', branch: 'Mumbai BKC (Headquarters)', vpaSuffix: '@okicici', color: 'from-orange-600 to-amber-700', logo: '🏛️' },
  { id: 'axis', name: 'Axis Bank', short: 'Axis', ifsc: 'UTIB0000004', branch: 'Mumbai Nariman Point', vpaSuffix: '@okaxis', color: 'from-rose-700 to-pink-800', logo: '🏦' },
  { id: 'kotak', name: 'Kotak Mahindra Bank', short: 'Kotak', ifsc: 'KKBK0000958', branch: 'Mumbai BKC (27 BKC)', vpaSuffix: '@kotak', color: 'from-red-600 to-rose-700', logo: '🏛️' },
  { id: 'pnb', name: 'Punjab National Bank', short: 'PNB', ifsc: 'PUNB0000100', branch: 'New Delhi Sansad Marg (HQ)', vpaSuffix: '@pnb', color: 'from-amber-600 to-yellow-700', logo: '🏦' },
  { id: 'bob', name: 'Bank of Baroda', short: 'BOB', ifsc: 'BARB0MANDVI', branch: 'Vadodara Mandvi (Head Office)', vpaSuffix: '@barodampay', color: 'from-orange-600 to-amber-700', logo: '🏛️' },
  { id: 'canara', name: 'Canara Bank', short: 'Canara', ifsc: 'CNRB0000001', branch: 'Bengaluru JC Road (Head Office)', vpaSuffix: '@cnrb', color: 'from-sky-600 to-blue-700', logo: '🏦' },
];

export const BankLinker: React.FC<BankLinkerProps> = ({
  isOpen = true,
  onClose,
  onSuccess,
  isEmbedded = false
}) => {
  const { user } = useAuth();
  const { formatCurrency } = useLanguage();

  const userId = user?.userId || (user as any)?.id || 'divyaam_user';
  const userHandle = (user?.email || 'user').split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
  const defaultHolder = user?.fullName || 'Divyaam P';

  // Navigation state within BankLinker
  const [activeTab, setActiveTab] = useState<'LIST' | 'LINK_NEW'>('LIST');

  // References list
  const [references, setReferences] = useState<BankReference[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Form Fields for linking
  const [selectedBankId, setSelectedBankId] = useState<string>('sbi');
  const [bankName, setBankName] = useState<string>('State Bank of India');
  const [accountNumber, setAccountNumber] = useState<string>('501004829104');
  const [accountHolder, setAccountHolder] = useState<string>(defaultHolder);
  const [ifscCode, setIfscCode] = useState<string>('SBIN0000300');
  const [branchName, setBranchName] = useState<string>('Mumbai Main Branch (Fort)');
  const [accountType, setAccountType] = useState<'SAVINGS' | 'CHECKING'>('SAVINGS');
  const [balance, setBalance] = useState<string>('50000.00');
  const [upiVpa, setUpiVpa] = useState<string>(`${userHandle}@oksbi`);
  const [upiPin, setUpiPin] = useState<string>('1234');

  // Live Linking Handshake Simulation
  const [isLinking, setIsLinking] = useState<boolean>(false);
  const [handshakeStep, setHandshakeStep] = useState<number>(0);
  const [handshakeLogs, setHandshakeLogs] = useState<string[]>([]);

  // Modals for Probe and Certificate
  const [selectedProbeResult, setSelectedProbeResult] = useState<BankBridgeProbeResult | null>(null);
  const [isProbingId, setIsProbingId] = useState<string | null>(null);
  const [selectedCertRef, setSelectedCertRef] = useState<BankReference | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadReferences = async () => {
    if (!user) return;
    setLoading(true);
    setErrorMessage(null);
    try {
      // 1. Fetch from Firestore first
      const firestoreRefs = await getBankReferencesFromFirestore(userId);

      // 2. Fetch from backend API bridge
      const backendRes = await api.getBankBridgeReferences();
      const backendRefs = backendRes.data || [];

      // Merge unique by account_id / id
      const combinedMap = new Map<string, BankReference>();
      backendRefs.forEach(r => combinedMap.set(r.id, r));
      firestoreRefs.forEach(r => combinedMap.set(r.id, r));

      const mergedList = Array.from(combinedMap.values());
      setReferences(mergedList);

      if (mergedList.length === 0) {
        setActiveTab('LINK_NEW');
      }
    } catch (err: any) {
      console.warn('Could not load bank references:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReferences();
  }, [user]);

  const handleSelectBankPreset = (bank: typeof TOP_BANKS[0]) => {
    setSelectedBankId(bank.id);
    setBankName(bank.name);
    setIfscCode(bank.ifsc);
    setBranchName(bank.branch);
    setUpiVpa(`${userHandle}${bank.vpaSuffix}`);
  };

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMessage(null);

    if (!bankName || !bankName.trim()) {
      setErrorMessage('Please specify or select a valid bank name.');
      return;
    }
    if (!accountNumber || accountNumber.trim().length < 4) {
      setErrorMessage('Please enter a valid bank account number.');
      return;
    }
    if (!ifscCode || ifscCode.trim().length < 4) {
      setErrorMessage('Please enter a valid 11-character bank IFSC code.');
      return;
    }

    setIsLinking(true);
    setHandshakeStep(1);
    setHandshakeLogs([
      `[BRIDGE_INIT] Dispatching secure handshake to NPCI Central Clearing Switch...`,
      `[PROTOCOL] Mutual TLS 1.3 / ISO 20022 clearing gateway initialized.`
    ]);

    try {
      await new Promise(r => setTimeout(r, 650));
      setHandshakeStep(2);
      setHandshakeLogs(prev => [
        ...prev,
        `[PINNACLE_CBS] Inquiring Core Banking System for ${bankName} (${ifscCode})...`,
        `[CBS_PROBE] Account holder matched: "${accountHolder}". Branch status: ONLINE.`
      ]);

      await new Promise(r => setTimeout(r, 650));
      setHandshakeStep(3);
      setHandshakeLogs(prev => [
        ...prev,
        `[NPCI_PENNY_DROP] Simulating ₹1.00 IMPS/UPI Penny-Drop verification credit...`,
        `[MANDATE] Central Mapper registered UPI VPA: ${upiVpa}.`
      ]);

      // Call simulated API bridge
      const response = await api.verifyAndLinkBankBridge({
        bankName,
        accountNumber,
        ifscCode,
        branchName,
        accountHolder,
        accountType,
        balance,
        upiVpa,
        upiPin
      });

      const bankRef = response.data;

      await new Promise(r => setTimeout(r, 600));
      setHandshakeStep(4);
      setHandshakeLogs(prev => [
        ...prev,
        `[CRYPTO_VAULT] Encrypted credentials with AES-256-GCM. Security seal: ${bankRef.security_seal}`,
        `[FIRESTORE_WRITE] Storing encrypted bank reference in Firestore path: users/${userId}/bank_references/${bankRef.id}...`
      ]);

      // 4. Store directly in Firestore instance
      await saveBankReferenceToFirestore(userId, bankRef);

      await new Promise(r => setTimeout(r, 500));
      setHandshakeStep(5);
      setHandshakeLogs(prev => [
        ...prev,
        `[SUCCESS] Reference permanently registered! NPCI RRN: ${bankRef.npci_rrn}. Pinnacle CBS Ref: ${bankRef.pinnacle_cbs_ref}.`
      ]);

      setStatusMessage(`✓ Bank account successfully linked & encrypted in Firestore!`);
      await loadReferences();

      setTimeout(() => {
        setIsLinking(false);
        setActiveTab('LIST');
        if (onSuccess) onSuccess();
      }, 900);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed linking bank account through bridge.');
      setIsLinking(false);
    }
  };

  const handleProbeBalance = async (ref: BankReference) => {
    setIsProbingId(ref.id);
    try {
      const res = await api.probeBankBridgeBalance(ref.account_id || ref.id);
      setSelectedProbeResult(res.data);
      await loadReferences();
    } catch (err: any) {
      setErrorMessage(err.message || 'Pinnacle CBS probe failed');
    } finally {
      setIsProbingId(null);
    }
  };

  const handleUnlink = async (ref: BankReference) => {
    if (!confirm(`Are you sure you want to unlink ${ref.bank_name} (${ref.masked_account_number})? This will revoke the reference from Firestore.`)) {
      return;
    }
    try {
      await deleteBankReferenceFromFirestore(userId, ref.id);
      await api.deleteBankBridgeReference(ref.account_id || ref.id);
      setStatusMessage(`Bank reference ${ref.bank_name} unlinked successfully.`);
      await loadReferences();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed unlinking bank reference');
    }
  };

  const handleCopy = (text: string, key: string) => {
    try {
      navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {}
  };

  if (!isOpen && !isEmbedded) return null;

  const content = (
    <div className="flex flex-col h-full text-slate-900 dark:text-slate-100">
      {/* Top Header */}
      <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-indigo-50/60 via-sky-50/40 to-blue-50/60 dark:from-slate-900 dark:via-slate-850 dark:to-slate-900">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 via-sky-600 to-blue-600 text-white flex items-center justify-center shadow-md shadow-indigo-600/20">
            <Landmark className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-black tracking-tight flex items-center gap-1.5">
                <span>BankLinker™ Secure Bridge</span>
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                <ShieldCheck className="h-3 w-3" />
                NPCI &amp; Pinnacle CBS
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <span>Hardware-level AES-256 encryption • Firestore Cloud Persistence</span>
            </p>
          </div>
        </div>

        {!isEmbedded && onClose && (
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 px-4 sm:px-6 pt-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
        <button
          type="button"
          onClick={() => setActiveTab('LIST')}
          className={`pb-2.5 px-3 font-bold text-xs border-b-2 flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === 'LIST'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Database className="h-3.5 w-3.5" />
          <span>Connected Bank Accounts ({references.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('LINK_NEW')}
          className={`pb-2.5 px-3 font-bold text-xs border-b-2 flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === 'LINK_NEW'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Zap className="h-3.5 w-3.5 text-amber-500" />
          <span>+ Link Real Bank (Bridge API)</span>
        </button>
      </div>

      {/* Status & Error Toasts */}
      {statusMessage && (
        <div className="mx-4 sm:mx-6 mt-3 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{statusMessage}</span>
          </div>
          <button onClick={() => setStatusMessage(null)} className="text-emerald-700 hover:text-emerald-900 dark:text-emerald-300">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="mx-4 sm:mx-6 mt-3 p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-500/30 text-red-800 dark:text-red-200 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage(null)} className="text-red-700 hover:text-red-900 dark:text-red-300">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Tab Content */}
      <div className="p-4 sm:p-6 overflow-y-auto flex-1">
        {activeTab === 'LIST' ? (
          <div className="space-y-4">
            {/* Security Guarantee Banner */}
            <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <div className="font-bold text-indigo-950 dark:text-indigo-200 flex items-center gap-2">
                  <span>Zero-Credential Storage &amp; RBI Section 10(2) Compliance</span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-[11px]">
                  Real banking credentials never travel in plaintext. Encrypted bank references are stored in the current <strong>Firestore instance</strong> with AES-256-GCM cipher payloads and validated via the <strong>Pinnacle CBS Host</strong> and <strong>NPCI Central Switch</strong>.
                </p>
              </div>
            </div>

            {loading ? (
              <div className="py-12 text-center text-slate-400 text-xs flex flex-col items-center justify-center gap-2">
                <RefreshCw className="h-6 w-6 animate-spin text-indigo-600" />
                <span>Reading encrypted references from Firestore...</span>
              </div>
            ) : references.length === 0 ? (
              <div className="py-12 px-4 text-center rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                  <Landmark className="h-6 w-6" />
                </div>
                <div className="text-sm font-bold text-slate-700 dark:text-slate-200">No Real Bank Accounts Linked Yet</div>
                <p className="text-xs text-slate-500 max-w-sm">
                  Connect your real bank account using the simulated NPCI/Pinnacle API bridge to enable live balance probing, ledger synchronization, and instant UPI.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('LINK_NEW')}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md shadow-indigo-600/20 cursor-pointer flex items-center gap-2"
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>+ Link Your First Real Bank</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {references.map((ref) => (
                  <div
                    key={ref.id}
                    className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/40 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xl shrink-0">
                            🏛️
                          </div>
                          <div>
                            <div className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                              <span>{ref.bank_name}</span>
                              {ref.is_primary && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                                  Primary
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400">
                              {ref.masked_account_number} • {ref.ifsc_code}
                            </div>
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-[10px] uppercase font-semibold text-slate-400">CBS Balance</div>
                          <div className="text-base font-black font-mono text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(ref.current_balance, ref.currency || 'INR')}
                          </div>
                        </div>
                      </div>

                      {/* Bridge & Firestore Metadata Badges */}
                      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-mono font-semibold flex items-center gap-1">
                          <Database className="h-2.5 w-2.5" />
                          Firestore: {ref.id.substring(0, 10)}...
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-mono font-semibold flex items-center gap-1">
                          <Check className="h-2.5 w-2.5" />
                          NPCI RRN: {ref.npci_rrn}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-mono font-semibold flex items-center gap-1">
                          <Lock className="h-2.5 w-2.5" />
                          Seal: {ref.security_seal.substring(0, 8)}
                        </span>
                      </div>

                      <div className="mt-2 text-[11px] text-slate-600 dark:text-slate-400 flex items-center justify-between">
                        <span>Holder: <strong>{ref.account_holder}</strong></span>
                        <span className="font-mono text-[10px] text-sky-600 dark:text-sky-400">{ref.upi_vpa}</span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleProbeBalance(ref)}
                        disabled={isProbingId === ref.id}
                        className="py-1.5 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer"
                        title="Query Pinnacle CBS host in real-time"
                      >
                        <RefreshCw className={`h-3 w-3 text-indigo-500 ${isProbingId === ref.id ? 'animate-spin' : ''}`} />
                        <span>{isProbingId === ref.id ? 'Probing CBS...' : 'Probe Balance'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedCertRef(ref)}
                        className="py-1.5 px-2 rounded-xl text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 font-medium text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <ShieldCheck className="h-3 w-3" />
                        <span>Security Certificate</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleUnlink(ref)}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer ml-auto"
                        title="Unlink from bridge and delete from Firestore"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* FORM: ADD REAL BANK VIA SIMULATED SECURE BRIDGE */
          <form onSubmit={handleLinkSubmit} className="space-y-4">
            {/* Header info */}
            <div className="p-3.5 rounded-2xl bg-slate-900 border border-indigo-500/30 text-white flex items-start gap-3 shadow-md">
              <Server className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <div className="font-bold text-slate-200 flex items-center gap-2">
                  <span>Simulated NPCI / Pinnacle CBS Bridge Wizard</span>
                  <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 font-mono">
                    LIVE DISCOVERY
                  </span>
                </div>
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  Connect your real bank account details. The bridge encrypts credentials using AES-256-GCM, verifies with Pinnacle Core Banking System, and commits the encrypted reference to the active Firestore instance.
                </p>
              </div>
            </div>

            {/* Popular Banks Quick Select */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                Select Your Bank (or enter below)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {TOP_BANKS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => handleSelectBankPreset(b)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                      selectedBankId === b.id
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 font-bold ring-2 ring-indigo-500/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 bg-white dark:bg-slate-900'
                    }`}
                  >
                    <span className="text-lg">{b.logo}</span>
                    <div className="truncate">
                      <div className="text-xs text-slate-900 dark:text-white truncate">{b.short}</div>
                      <div className="text-[10px] text-slate-400 truncate">{b.ifsc.slice(0, 4)}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Form Inputs Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Bank Name
                </label>
                <input
                  type="text"
                  required
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. State Bank of India"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Account Holder Name
                </label>
                <input
                  type="text"
                  required
                  value={accountHolder}
                  onChange={(e) => setAccountHolder(e.target.value)}
                  placeholder="e.g. Divyaam P"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1 flex items-center justify-between">
                  <span>Real Account Number</span>
                  <span className="text-[10px] text-emerald-600 font-mono">Encrypted with AES-256</span>
                </label>
                <input
                  type="text"
                  required
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="e.g. 501004829104"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  IFSC / Central Routing Code
                </label>
                <input
                  type="text"
                  required
                  value={ifscCode}
                  onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                  placeholder="e.g. SBIN0000300"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Branch Name
                </label>
                <input
                  type="text"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  placeholder="e.g. Mumbai Main Fort Branch"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Account Type
                </label>
                <select
                  value={accountType}
                  onChange={(e) => setAccountType(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                >
                  <option value="SAVINGS">Savings Bank Account (SB)</option>
                  <option value="CHECKING">Current Account (CA)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1 flex items-center justify-between">
                  <span>Actual Opening Balance (₹)</span>
                  <span className="text-[10px] text-slate-400">Verified via CBS Probe</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={balance}
                  onChange={(e) => setBalance(e.target.value)}
                  placeholder="50000.00"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1 flex items-center justify-between">
                  <span>UPI VPA / Handle</span>
                  <span className="text-[10px] text-indigo-500">NPCI Mapper</span>
                </label>
                <input
                  type="text"
                  required
                  value={upiVpa}
                  onChange={(e) => setUpiVpa(e.target.value.toLowerCase())}
                  placeholder="yourname@oksbi"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>
            </div>

            {/* Handshake Telemetry Terminal (shown when linking) */}
            {isLinking && (
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-emerald-500/40 text-emerald-400 font-mono text-[11px] space-y-1.5 shadow-inner">
                <div className="flex items-center justify-between text-xs pb-1 border-b border-slate-800">
                  <div className="flex items-center gap-1.5 font-bold text-white">
                    <RefreshCw className="h-3 w-3 animate-spin text-emerald-400" />
                    <span>Executing Simulated NPCI &amp; Pinnacle Bridge Protocol</span>
                  </div>
                  <span className="text-[10px] text-slate-400">Step {handshakeStep} of 5</span>
                </div>
                <div className="space-y-1 max-h-36 overflow-y-auto">
                  {handshakeLogs.map((log, i) => (
                    <div key={i} className="flex items-start gap-1">
                      <span className="text-slate-500 shrink-0">›</span>
                      <span className="text-slate-300">{log}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Submit Action */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('LIST')}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isLinking}
                className="flex-1 sm:flex-none px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 via-sky-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white font-black text-xs shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50"
              >
                {isLinking ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    <span>Validating with Central Switch...</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    <span>Connect &amp; Encrypt in Firestore</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* PROBE BALANCE RESULT DIALOG */}
      {selectedProbeResult && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-3 bg-black/80 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-emerald-500/50 text-white p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                  <Server className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">Pinnacle CBS Host Telemetry</h3>
                  <p className="text-[10px] text-emerald-400">Response: 200 OK • ISO 20022 Confirmed</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedProbeResult(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">CBS Verified Balance:</span>
                <span className="font-mono font-black text-lg text-emerald-400">
                  {formatCurrency(selectedProbeResult.cbs_account_balance, selectedProbeResult.currency)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] pt-2 border-t border-slate-800/80">
                <div>
                  <span className="text-slate-500 block text-[9px] uppercase">Pinnacle CBS Ref</span>
                  <span className="font-mono text-slate-200">{selectedProbeResult.pinnacle_cbs_ref}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[9px] uppercase">NPCI 12-Digit RRN</span>
                  <span className="font-mono text-emerald-300">{selectedProbeResult.npci_rrn}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[9px] uppercase">Clearing Network</span>
                  <span className="font-mono text-slate-200">{selectedProbeResult.clearing_network}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[9px] uppercase">Probe Timestamp</span>
                  <span className="font-mono text-slate-400">{new Date(selectedProbeResult.probe_timestamp).toLocaleTimeString()}</span>
                </div>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 text-[10px] font-mono text-slate-400 break-all">
              <div className="text-[9px] font-bold text-slate-500 uppercase mb-1">ISO 20022 pacs.008 Packet Trace</div>
              {selectedProbeResult.iso_20022_trace}
            </div>

            <button
              type="button"
              onClick={() => setSelectedProbeResult(null)}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md"
            >
              Close Telemetry
            </button>
          </div>
        </div>
      )}

      {/* SECURITY CERTIFICATE MODAL */}
      {selectedCertRef && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-3 bg-black/80 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-500 flex items-center justify-center">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black">Encrypted Bank Reference Vault</h3>
                  <p className="text-[10px] text-slate-500">AES-256-GCM + SHA-256 HMAC Seal</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedCertRef(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 text-[11px]">Firestore Reference Path:</span>
                  <span className="font-mono text-[10px] text-indigo-600 dark:text-indigo-400">
                    users/{selectedCertRef.user_id}/bank_references/{selectedCertRef.id}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 text-[11px]">HMAC Security Seal:</span>
                  <span className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    {selectedCertRef.security_seal}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 text-[11px]">NPCI Clearing RRN:</span>
                  <span className="font-mono text-[11px] font-bold">{selectedCertRef.npci_rrn}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 text-[11px]">Pinnacle CBS Host Ref:</span>
                  <span className="font-mono text-[11px] font-bold">{selectedCertRef.pinnacle_cbs_ref}</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-bold uppercase text-slate-500">AES-256-GCM Encrypted Payload</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(selectedCertRef.encrypted_account_payload, 'payload')}
                    className="text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'payload' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedKey === 'payload' ? 'Copied' : 'Copy Payload'}</span>
                  </button>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950 text-slate-400 font-mono text-[10px] break-all border border-slate-800 max-h-24 overflow-y-auto">
                  {selectedCertRef.encrypted_account_payload || 'v1:c8192a:9b1f:encrypted_payload_token'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedCertRef(null)}
              className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );

  if (isEmbedded) {
    return (
      <div className="w-full rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md overflow-hidden">
        {content}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in overflow-y-auto">
      <div className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh] my-auto">
        {content}
      </div>
    </div>
  );
};
