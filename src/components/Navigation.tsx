import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import { Language } from '../i18n/translations';
import {
  LayoutDashboard,
  Wallet,
  Smartphone,
  ArrowDownLeft,
  ArrowUpRight,
  Receipt,
  Tags,
  PieChart,
  Target,
  CalendarDays,
  TrendingUp,
  Landmark,
  Scale,
  BarChart3,
  Monitor,
  Settings,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
  ShieldCheck,
  Globe,
  QrCode,
  Zap,
  Camera
} from 'lucide-react';

export type PageId =
  | 'dashboard'
  | 'accounts'
  | 'linked'
  | 'income'
  | 'expenses'
  | 'transactions'
  | 'categories'
  | 'budget'
  | 'savings'
  | 'bills'
  | 'investments'
  | 'assets'
  | 'networth'
  | 'reports'
  | 'settings';

interface NavigationProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  onOpenDesktopSimulator: () => void;
  onOpenQrScanner?: () => void;
  onOpenUpiPay?: () => void;
  onOpenBankSwitch?: () => void;
}

export const Navigation: React.FC<NavigationProps> = ({
  currentPage,
  onNavigate,
  onOpenDesktopSimulator,
  onOpenQrScanner,
  onOpenUpiPay,
  onOpenBankSwitch,
}) => {
  const { user, logout, theme, toggleTheme } = useAuth();
  const { t, language, setLanguage } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navSections = [
    {
      title: t('navCoreFinance'),
      items: [
        { id: 'dashboard' as PageId, label: t('navDashboard'), icon: LayoutDashboard },
        { id: 'accounts' as PageId, label: t('navAccounts'), icon: Wallet },
        { id: 'linked' as PageId, label: t('navLinked'), icon: Smartphone, badge: 'Auto-Sync' },
        { id: 'income' as PageId, label: t('navIncome'), icon: ArrowDownLeft },
        { id: 'expenses' as PageId, label: t('navExpenses'), icon: ArrowUpRight },
        { id: 'transactions' as PageId, label: t('navTransactions'), icon: Receipt },
        { id: 'categories' as PageId, label: t('navCategories'), icon: Tags },
      ],
    },
    {
      title: t('navBudgetsGoals'),
      items: [
        { id: 'budget' as PageId, label: t('navMonthlyBudget'), icon: PieChart },
        { id: 'savings' as PageId, label: t('navSavingsGoals'), icon: Target },
        { id: 'bills' as PageId, label: t('navBillsSubscriptions'), icon: CalendarDays },
      ],
    },
    {
      title: t('navWealthAssets'),
      items: [
        { id: 'investments' as PageId, label: t('navInvestments'), icon: TrendingUp },
        { id: 'assets' as PageId, label: t('navAssetsLiabilities'), icon: Landmark },
        { id: 'networth' as PageId, label: t('navNetWorth'), icon: Scale },
        { id: 'reports' as PageId, label: t('navReportsAnalytics'), icon: BarChart3 },
      ],
    },
  ];

  const handleNavClick = (page: PageId) => {
    onNavigate(page);
    setMobileMenuOpen(false);
  };

  return (
    <>
      {/* Mobile Top Bar */}
      <div className="lg:hidden flex items-center justify-between px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-40 transition-colors">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-sky-600 to-indigo-600 flex items-center justify-center text-white font-bold text-sm shadow">
            PP
          </div>
          <div>
            <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white">
              {t('appName')}
            </span>
            <span className="ml-1.5 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              {t('freeFirst')}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {/* Quick Mobile Scan QR Button */}
          {onOpenQrScanner && (
            <button
              onClick={onOpenQrScanner}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-xs cursor-pointer active:scale-95"
              title="Scan any UPI QR"
            >
              <span>📷</span>
              <span>Scan</span>
            </button>
          )}

          {/* Quick Mobile UPI Pay Button */}
          {onOpenUpiPay && (
            <button
              onClick={onOpenUpiPay}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs shadow-xs cursor-pointer active:scale-95"
              title="UPI Super Pay"
            >
              <Zap className="h-3 w-3 fill-slate-950" />
              <span>Pay</span>
            </button>
          )}

          {/* Mobile Language Switcher */}
          <select
            value={language}
            onChange={e => setLanguage(e.target.value as Language)}
            className="text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 focus:outline-hidden"
          >
            <option value="en">EN</option>
            <option value="hi">हिन्दी</option>
            <option value="mr">मराठी</option>
            <option value="te">తెలుగు</option>
          </select>

          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title={t('toggleTheme')}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-indigo-600" />}
          </button>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Sidebar for Desktop & Mobile drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 flex flex-col border-r transition-colors duration-200 ease-in-out lg:translate-x-0 ${
          theme === 'dark'
            ? 'bg-slate-900 text-slate-300 border-slate-800'
            : 'bg-white text-slate-800 border-slate-200'
        } ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className={`p-5 border-b flex items-center justify-between ${
          theme === 'dark' ? 'border-slate-800/80' : 'border-slate-200'
        }`}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center text-white font-black text-base shadow-lg shadow-sky-500/20">
              PP
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className={`font-black text-lg tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{t('appName')}</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <ShieldCheck className="h-3 w-3 text-emerald-500" /> {t('appTagline')}
              </p>
            </div>
          </div>
        </div>

        {/* Quick Action Buttons in Sidebar */}
        <div className={`p-3 border-b grid grid-cols-2 gap-2 ${
          theme === 'dark' ? 'border-slate-800/80' : 'border-slate-200'
        }`}>
          {onOpenQrScanner && (
            <button
              type="button"
              onClick={() => { onOpenQrScanner(); setMobileMenuOpen(false); }}
              className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-md shadow-emerald-600/20 cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <span className="text-sm">📷</span>
              <span>Scan QR</span>
            </button>
          )}

          {onOpenUpiPay && (
            <button
              type="button"
              onClick={() => { onOpenUpiPay(); setMobileMenuOpen(false); }}
              className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-slate-950 font-black text-xs shadow-md shadow-amber-500/20 cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <Zap className="h-3.5 w-3.5 fill-slate-950" />
              <span>UPI Pay</span>
            </button>
          )}
        </div>

        {/* Pinnacle CBS & NPCI Switch Legal Gateway Button */}
        {onOpenBankSwitch && (
          <div className="px-3 pb-2 border-b border-slate-200 dark:border-slate-800/80">
            <button
              type="button"
              onClick={() => { onOpenBankSwitch(); setMobileMenuOpen(false); }}
              className="w-full flex items-center justify-between py-1.5 px-2.5 rounded-xl bg-indigo-50/80 hover:bg-indigo-100/80 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300 text-xs font-bold cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>Pinnacle &amp; NPCI Switch</span>
              </div>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono font-bold">ONLINE</span>
            </button>
          </div>
        )}

        {/* Navigation Sections */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6 scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-slate-800">
          {navSections.map(sec => (
            <div key={sec.title} className="space-y-1">
              <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {sec.title}
              </div>
              {sec.items.map(item => {
                const Icon = item.icon;
                const active = currentPage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                      active
                        ? 'bg-sky-600 text-white font-semibold shadow-md shadow-sky-600/30'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon className={`h-4 w-4 ${active ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`} />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {item.badge && (
                      <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}

          {/* Desktop Client Companion Launcher */}
          <div className="pt-2">
            <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
              {t('navDesktopSync')}
            </div>
            <button
              onClick={() => {
                onOpenDesktopSimulator();
                setMobileMenuOpen(false);
              }}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-sky-50 to-indigo-50 dark:from-sky-950/60 dark:to-indigo-950/60 border border-sky-200 dark:border-sky-500/30 text-sky-700 dark:text-sky-300 hover:border-sky-400 hover:text-sky-950 dark:hover:text-white transition-all cursor-pointer shadow-xs group"
            >
              <div className="flex items-center gap-2.5">
                <Monitor className="h-4 w-4 text-sky-600 dark:text-sky-400 group-hover:scale-110 transition-transform" />
                <span>{t('navDesktopSync')}</span>
              </div>
              <span className="text-[10px] bg-sky-500/20 text-sky-700 dark:text-sky-300 px-1.5 py-0.5 rounded font-mono font-bold">
                Live
              </span>
            </button>
          </div>
        </nav>

        {/* User Profile & Footer Controls */}
        <div className={`p-3 border-t space-y-2 ${
          theme === 'dark' ? 'border-slate-800/80 bg-slate-950/50' : 'border-slate-200 bg-slate-50'
        }`}>
          {/* Language Switcher in Sidebar */}
          <div className={`flex items-center justify-between px-2 py-1 rounded-lg border ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
              <Globe className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              <span>{t('selectLanguage')}:</span>
            </div>
            <select
              value={language}
              onChange={e => setLanguage(e.target.value as Language)}
              className={`text-xs font-semibold px-2 py-1 rounded border focus:outline-hidden cursor-pointer ${
                theme === 'dark' ? 'bg-slate-800 text-slate-200 border-slate-700' : 'bg-slate-100 text-slate-800 border-slate-200'
              }`}
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="mr">मराठी (Marathi)</option>
              <option value="te">తెలుగు (Telugu)</option>
            </select>
          </div>

          {/* Quick Settings & Theme */}
          <div className="flex items-center justify-between px-2">
            <button
              onClick={() => handleNavClick('settings')}
              className={`flex items-center gap-2 text-xs transition-colors cursor-pointer ${
                currentPage === 'settings' ? 'text-sky-600 dark:text-sky-400 font-semibold' : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Settings className="h-4 w-4" />
              <span>{t('navSettings')}</span>
            </button>

            <button
              onClick={toggleTheme}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                theme === 'dark'
                  ? 'text-slate-400 hover:text-white hover:bg-slate-800'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
              title={t('toggleTheme')}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-indigo-600" />}
            </button>
          </div>

          {/* User pill & Logout */}
          <div className={`flex items-center justify-between p-2 rounded-xl border ${
            theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-sky-600/15 text-sky-600 dark:text-sky-400 flex items-center justify-center font-bold text-xs uppercase shrink-0 border border-sky-500/30">
                {user?.fullName?.charAt(0) || 'U'}
              </div>
              <div className="overflow-hidden">
                <div className={`text-xs font-semibold truncate ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>{user?.fullName || 'User'}</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{user?.email}</div>
              </div>
            </div>
            <button
              onClick={logout}
              title={t('signOut')}
              className="p-1.5 rounded-lg text-slate-500 hover:text-red-500 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-500/10 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Backdrop for mobile */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs lg:hidden"
        />
      )}
    </>
  );
};
