import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import { Language } from '../i18n/translations';
import { DevOtpBanner } from '../components/DevOtpBanner';
import { api } from '../services/api';
import { googleSignIn as firebaseGoogleSignIn, setCachedAccessToken } from '../services/googleAuth';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  ShieldCheck,
  Mail,
  Lock,
  User,
  KeyRound,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Globe,
  Sun,
  Moon,
  Database,
  RefreshCw,
  Coins,
  X
} from 'lucide-react';

type AuthMode = 'LOGIN' | 'REGISTER' | 'VERIFY_OTP' | 'FORGOT_PASSWORD' | 'RESET_PASSWORD';

declare global {
  interface Window {
    google?: any;
  }
}

export const AuthPage: React.FC = () => {
  const { login, googleLogin, register, verifyOtp, completeAuthSession, pendingEmail, setPendingEmail, devOtp, setDevOtp, theme, toggleTheme } = useAuth();
  const { t, language, setLanguage } = useLanguage();
  const errorRef = useRef<HTMLDivElement | null>(null);

  const [mode, setMode] = useState<AuthMode>('LOGIN');
  const [loginMethod, setLoginMethod] = useState<'OTP' | 'PASSWORD'>('OTP');
  const [otpPurpose, setOtpPurpose] = useState<'REGISTRATION' | 'LOGIN' | 'PASSWORD_RESET'>('LOGIN');
  const [identifier, setIdentifier] = useState(''); // email or username
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [accountExistsHelp, setAccountExistsHelp] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Google Auth State
  const [isGoogleConnecting, setIsGoogleConnecting] = useState(false);

  // Real-time dispatched email from pocketpilot@gmail.com
  const [latestDispatchedEmail, setLatestDispatchedEmail] = useState<any | null>(null);

  const clearMessages = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setAccountExistsHelp(false);
  };

  useEffect(() => {
    if (errorMessage && errorRef.current) {
      errorRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [errorMessage]);

  // Poll for real-time OTP dispatches from pocketpilot@gmail.com
  useEffect(() => {
    if (mode !== 'VERIFY_OTP' && mode !== 'RESET_PASSWORD') return;
    const target = (pendingEmail || email || identifier).trim().toLowerCase();
    if (!target || !target.includes('@')) return;

    let isMounted = true;
    const fetchLatestEmail = async () => {
      try {
        const res = await fetch(`/api/auth/latest-email?email=${encodeURIComponent(target)}`);
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data && isMounted) {
            setLatestDispatchedEmail(json.data);
            if (json.data.otpCode) {
              setDevOtp(json.data.otpCode);
            }
          }
        }
      } catch {
        // Silently continue
      }
    };

    fetchLatestEmail();
    const interval = setInterval(fetchLatestEmail, 2000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [mode, pendingEmail, email, identifier, setDevOtp]);

  // Initialize Google Identity Services if a valid client ID is provided in environment
  useEffect(() => {
    try {
      const clientId = firebaseConfig?.oAuthClientId || (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GOOGLE_CLIENT_ID) || '';
      if (clientId && window.google?.accounts?.id) {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response: any) => {
            if (response.credential) {
              clearMessages();
              setIsSubmitting(true);
              try {
                await googleLogin({ credential: response.credential });
              } catch (err: any) {
                setErrorMessage(err.message || 'Google authentication failed.');
              } finally {
                setIsSubmitting(false);
              }
            }
          },
          auto_select: false,
        });
      }
    } catch {
      // Ignored
    }
  }, [googleLogin]);

  const handleSendEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    const target = email.trim().toLowerCase();
    if (!target || !target.includes('@')) {
      setErrorMessage('Please enter a valid email address to receive your sign-in verification code.');
      return;
    }
    setIsSubmitting(true);
    setOtpCode('');
    setLatestDispatchedEmail(null);
    try {
      const res = await api.sendOtp({ email: target, purpose: 'LOGIN' });
      if (res.devOtp) setDevOtp(res.devOtp);
      setPendingEmail(target);
      setOtpPurpose('LOGIN');
      setSuccessMessage(
        res.emailDelivery?.smtpConfigured
          ? `A 6-digit verification code has been emailed to ${target}. Please enter it below to sign in.`
          : `Your 6-digit verification code for ${target} is ready below (live email delivery is not configured yet). Enter it to sign in.`
      );
      setMode('VERIFY_OTP');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to generate verification code. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    setIsSubmitting(true);
    try {
      const res = await register(email, password, fullName, currency);
      if (res.devOtp) setDevOtp(res.devOtp);
      setPendingEmail(email);
      setOtpPurpose('REGISTRATION');
      setSuccessMessage(res.message || t('createAccountSubtitle'));
      setMode('VERIFY_OTP');
    } catch (err: any) {
      if (err.accountExists) {
        setAccountExistsHelp(true);
        setErrorMessage(err.message || 'An account with this email already exists in the database.');
      } else if (err.devOtp) {
        setDevOtp(err.devOtp);
        setPendingEmail(email);
        setOtpPurpose('REGISTRATION');
        setSuccessMessage(err.message || 'OTP dispatched to your email.');
        setMode('VERIFY_OTP');
      } else {
        setErrorMessage(err.message || 'Registration failed. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    setIsSubmitting(true);
    try {
      const res = await login(identifier, password, 'WEB');
      if (res.requiresVerification) {
        const target = res.targetEmail || identifier;
        setPendingEmail(target);
        if (res.devOtp) setDevOtp(res.devOtp);
        setMode('VERIFY_OTP');
        setSuccessMessage(res.message || 'Verification required');
      }
    } catch (err: any) {
      if (err.requiresVerification || err.devOtp) {
        const target = err.targetEmail || identifier;
        setPendingEmail(target);
        if (err.devOtp) setDevOtp(err.devOtp);
        setMode('VERIFY_OTP');
        setSuccessMessage(err.message || 'Verification required');
      } else {
        const rawMsg = err.message || '';
        const cleanMsg = rawMsg.includes('Unexpected token') || rawMsg.includes('not valid JSON')
          ? 'Unable to connect to PocketPilot server. Please try signing in again.'
          : (rawMsg || 'Login failed. Please check your credentials.');
        setErrorMessage(cleanMsg);
        if (err.isGoogleLinked || err.canGoogleSignIn) {
          setAccountExistsHelp(true);
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRealGooglePopupSignIn = async () => {
    clearMessages();
    setIsSubmitting(true);
    setIsGoogleConnecting(true);
    try {
      const res = await firebaseGoogleSignIn();
      if (res && (res.idToken || res.accessToken)) {
        if (res.accessToken) {
          setCachedAccessToken(res.accessToken);
        }
        await googleLogin({
          idToken: res.idToken,
          accessToken: res.accessToken,
          clientType: 'WEB',
        });
      } else {
        throw new Error('Could not obtain a verified Google sign-in token. Please try again.');
      }
    } catch (popupErr: any) {
      console.error('[GOOGLE AUTH ERROR]', popupErr);
      const msg = popupErr.message || 'Google authentication failed. Please try again.';
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
      setIsGoogleConnecting(false);
    }
  };

  const handleVerifyOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    setIsSubmitting(true);
    try {
      const targetEmail = (pendingEmail || email || identifier).trim().toLowerCase();
      const purpose = mode === 'RESET_PASSWORD' ? 'PASSWORD_RESET' : otpPurpose;
      await verifyOtp(targetEmail, otpCode, purpose);
    } catch (err: any) {
      setErrorMessage(err.message || 'Verification failed. Please check the code.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    setIsSubmitting(true);
    try {
      const target = identifier || email;
      const res = await api.forgotPassword(target);
      if (res.devOtp) setDevOtp(res.devOtp);
      const targetEmail = (res as any).targetEmail || target;
      setPendingEmail(targetEmail);
      setSuccessMessage(res.message || 'A 6-digit recovery OTP has been sent from pocketpilot@gmail.com.');
      setMode('RESET_PASSWORD');
    } catch (err: any) {
      setErrorMessage(err.message || 'Unable to find registered account. Please check the email/username.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();

    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter.');
      return;
    }
    if (newPassword.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const target = pendingEmail || identifier || email;
      const res = await api.resetPassword({
        email: target,
        otpCode,
        newPassword
      });

      if ((res as any).data?.token) {
        completeAuthSession((res as any).data);
        return;
      }

      setSuccessMessage(res.message || 'Password reset successful! Please sign in with your new password.');
      setMode('LOGIN');
      setPassword('');
      setOtpCode('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setErrorMessage(err.message || 'Password reset failed. Please ensure OTP code is correct.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0) return;
    clearMessages();
    try {
      const targetEmail = (pendingEmail || email || identifier).trim().toLowerCase();
      const purpose = mode === 'RESET_PASSWORD' ? 'PASSWORD_RESET' : otpPurpose;
      const res = await api.sendOtp({ email: targetEmail, purpose });
      if (res.devOtp) setDevOtp(res.devOtp);
      setOtpCode('');
      setSuccessMessage(
        res.emailDelivery?.smtpConfigured
          ? `A fresh 6-digit verification code has been emailed to ${targetEmail}.`
          : `A fresh 6-digit verification code for ${targetEmail} is ready below.`
      );
      setResendCooldown(30);
      const timer = setInterval(() => {
        setResendCooldown(prev => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to resend code');
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 selection:bg-cyan-500 selection:text-white relative overflow-hidden transition-colors duration-200">
      {/* Dynamic ambient backdrop glows */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[350px] bg-gradient-to-b from-cyan-500/10 dark:from-cyan-500/15 via-emerald-500/5 dark:via-emerald-500/10 to-transparent rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-96 h-96 bg-blue-500/5 dark:bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/3 left-10 w-80 h-80 bg-emerald-500/5 dark:bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top Bar with Language Selector and Theme Toggle */}
      <header className="relative z-20 w-full max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 via-sky-500 to-emerald-400 text-white font-black text-lg flex items-center justify-center shadow-lg shadow-cyan-500/20">
            PP
          </div>
          <div>
            <div className="font-black text-base tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
              <span>{t('appName')}</span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                {t('freeFirst')}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
              {t('appTagline')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Language Switcher */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700/80 text-xs shadow-sm dark:shadow-md backdrop-blur-md">
            <Globe className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
            <select
              value={language}
              onChange={e => setLanguage(e.target.value as Language)}
              aria-label="Language"
              className="bg-transparent text-slate-800 dark:text-slate-200 font-semibold focus:outline-none cursor-pointer text-xs"
            >
              <option value="en" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">English</option>
              <option value="hi" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">हिन्दी (Hindi)</option>
              <option value="mr" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">मराठी (Marathi)</option>
              <option value="te" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">తెలుగు (Telugu)</option>
            </select>
          </div>

          {/* Theme Toggle - Works synchronously in light & dark */}
          <button
            onClick={toggleTheme}
            className="p-2 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-400 transition-all cursor-pointer shadow-sm dark:shadow-md active:scale-95"
            title={t('toggleTheme')}
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-600" />
            )}
          </button>
        </div>
      </header>

      {/* Main Authentication Container */}
      <main className="relative z-10 w-full max-w-md mx-auto px-4 py-4 sm:py-8 my-auto">
        {/* Global Dev OTP Banner if code is live in memory */}
        <div className="mb-4">
          <DevOtpBanner onApplyOtp={code => setOtpCode(code)} />
        </div>

        {/* Auth Card */}
        <div className="bg-white dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl dark:shadow-2xl p-6 sm:p-8 backdrop-blur-xl relative transition-colors duration-200">
          {/* Database Security Badge */}
          <div className="mb-5 flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
              <Database className="h-3.5 w-3.5 shrink-0" />
              <span>{t('sharedDbConnected')}</span>
            </div>
            <span className="text-[11px] text-slate-500 font-mono">
              pocketpilot@gmail.com
            </span>
          </div>

          {/* Error Message */}
          {errorMessage && (
            <div ref={errorRef} className="mb-5 rounded-2xl border border-red-500/30 bg-red-50 dark:bg-red-950/40 p-4 text-xs text-red-700 dark:text-red-300 flex flex-col gap-2 animate-in fade-in">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-500 dark:text-red-400 mt-0.5" />
                <span className="leading-relaxed font-medium">{errorMessage}</span>
              </div>
              {accountExistsHelp && (
                <div className="pt-2 border-t border-red-200 dark:border-red-500/20 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleRealGooglePopupSignIn}
                    disabled={isSubmitting || isGoogleConnecting}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer transition-colors shadow flex items-center gap-1.5"
                  >
                    <span>⚡ Sign in with Google</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearMessages();
                      setIdentifier(email || identifier);
                      setMode('LOGIN');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs cursor-pointer transition-colors shadow"
                  >
                    👉 {t('signInTitle')} ({email || identifier})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearMessages();
                      setIdentifier(email || identifier);
                      setMode('FORGOT_PASSWORD');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-cyan-800 dark:text-cyan-300 font-medium text-xs cursor-pointer transition-colors border border-slate-300 dark:border-slate-700"
                  >
                    🔑 {t('forgotPasswordLink')}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Success Message */}
          {successMessage && (
            <div className="mb-5 rounded-2xl border border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/40 p-4 text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2.5 animate-in fade-in">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
              <span className="leading-relaxed font-medium">{successMessage}</span>
            </div>
          )}

          {/* ================= MODE: LOGIN ================= */}
          {mode === 'LOGIN' && (
            <div className="space-y-4">
              <div>
                <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                  {t('signInTitle')}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {t('signInSubtitle')}
                </p>
              </div>

              {/* Official Google Sign-In Button */}
              <button
                type="button"
                onClick={handleRealGooglePopupSignIn}
                disabled={isSubmitting || isGoogleConnecting}
                className="w-full py-3 px-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 shadow-xs hover:shadow text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center justify-center gap-3 cursor-pointer transition-all active:scale-[0.99] disabled:opacity-60"
              >
                {isGoogleConnecting ? (
                  <>
                    <RefreshCw className="w-4 h-4 shrink-0 animate-spin text-cyan-600" />
                    <span>Connecting to Google...</span>
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                    <span>Sign in with Google</span>
                  </>
                )}
              </button>

              {/* Divider */}
              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800"></div>
                <span className="flex-shrink mx-3 text-[11px] uppercase tracking-wider text-slate-400 dark:text-slate-500 font-bold">
                  {t('orDivider')}
                </span>
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800"></div>
              </div>

              {/* Login Method Tabs */}
              <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    clearMessages();
                    if (!email && identifier.includes('@')) {
                      setEmail(identifier);
                    }
                    setLoginMethod('OTP');
                  }}
                  className={`py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    loginMethod === 'OTP'
                      ? 'bg-white dark:bg-slate-900 text-cyan-600 dark:text-cyan-400 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>Email OTP Sign-In</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearMessages();
                    if (!identifier && email) {
                      setIdentifier(email);
                    }
                    setLoginMethod('PASSWORD');
                  }}
                  className={`py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    loginMethod === 'PASSWORD'
                      ? 'bg-white dark:bg-slate-900 text-cyan-600 dark:text-cyan-400 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Password Log In</span>
                </button>
              </div>

              {loginMethod === 'OTP' ? (
                <form onSubmit={handleSendEmailOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                      Enter Your Gmail or Email Address
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all font-medium placeholder-slate-400 dark:placeholder-slate-600"
                        placeholder="divyaam2008@gmail.com"
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                      A 6-digit verification code will be generated immediately for sign-in.
                    </p>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-600 via-sky-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 font-bold text-white text-sm transition-all shadow-md shadow-cyan-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 active:scale-[0.99]"
                    >
                      {isSubmitting ? (
                        <>
                          <RefreshCw className="h-4 w-4 animate-spin" />
                          <span>Sending OTP to Email...</span>
                        </>
                      ) : (
                        <>
                          <span>Send OTP to Email &amp; Verify</span>
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                      {t('emailOrUsername')}
                    </label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={identifier}
                        onChange={e => setIdentifier(e.target.value)}
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all font-medium placeholder-slate-400 dark:placeholder-slate-600"
                        placeholder="divyaam2008@gmail.com"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                        {t('password')}
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          clearMessages();
                          setMode('FORGOT_PASSWORD');
                        }}
                        className="text-xs text-cyan-600 dark:text-cyan-400 hover:text-cyan-500 dark:hover:text-cyan-300 font-semibold cursor-pointer transition-colors"
                      >
                        {t('forgotPasswordLink')}
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all font-medium placeholder-slate-400 dark:placeholder-slate-600"
                        placeholder="••••••••"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-600 via-sky-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 font-bold text-white text-sm transition-all shadow-md shadow-cyan-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 active:scale-[0.99]"
                    >
                      {isSubmitting ? (
                        <>
                          <RefreshCw className="h-4 w-4 animate-spin" />
                          <span>{t('signingIn')}</span>
                        </>
                      ) : (
                        <>
                          <span>Sign In with Password</span>
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {/* Informational security note */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 flex items-start gap-2 leading-relaxed">
                <ShieldCheck className="h-4 w-4 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                <span>{t('onlyDatabaseAccountsNote')}</span>
              </div>

              <div className="pt-2 text-center text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800/80">
                {t('dontHaveAccount')}{' '}
                <button
                  type="button"
                  onClick={() => {
                    clearMessages();
                    if (identifier.includes('@')) {
                      setEmail(identifier);
                    }
                    setMode('REGISTER');
                  }}
                  className="font-bold text-cyan-600 dark:text-cyan-400 hover:text-cyan-500 dark:hover:text-cyan-300 cursor-pointer transition-colors"
                >
                  {t('createAccountTitle')}
                </button>
              </div>
            </div>
          )}

          {/* ================= MODE: REGISTER ================= */}
          {mode === 'REGISTER' && (
            <div className="space-y-4">
              <div>
                <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                  {t('createAccountTitle')}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {t('createAccountSubtitle')}
                </p>
              </div>

              {/* Official Google Sign-In Button */}
              <button
                type="button"
                onClick={handleRealGooglePopupSignIn}
                disabled={isSubmitting || isGoogleConnecting}
                className="w-full py-3 px-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 shadow-xs hover:shadow text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center justify-center gap-3 cursor-pointer transition-all active:scale-[0.99] disabled:opacity-60"
              >
                {isGoogleConnecting ? (
                  <>
                    <RefreshCw className="w-4 h-4 shrink-0 animate-spin text-cyan-600" />
                    <span>Connecting to Google...</span>
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                    <span>Continue with Google</span>
                  </>
                )}
              </button>

              {/* Divider */}
              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800"></div>
                <span className="flex-shrink mx-3 text-[11px] uppercase tracking-wider text-slate-400 dark:text-slate-500 font-bold">
                  {t('orDivider')}
                </span>
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800"></div>
              </div>

              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    {t('fullName')}
                  </label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={e => setFullName(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all font-medium placeholder-slate-400 dark:placeholder-slate-600"
                      placeholder="Divyaam"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    {t('emailAddress')}
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all font-medium placeholder-slate-400 dark:placeholder-slate-600"
                      placeholder="divyaam2008@gmail.com"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    {t('currency')}
                  </label>
                  <div className="relative">
                    <Coins className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <select
                      value={currency}
                      onChange={e => setCurrency(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all font-medium cursor-pointer"
                    >
                      <option value="INR" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">INR (₹) - Indian Rupee</option>
                      <option value="USD" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">USD ($) - US Dollar</option>
                      <option value="EUR" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">EUR (€) - Euro</option>
                      <option value="GBP" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">GBP (£) - British Pound</option>
                      <option value="CAD" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">CAD ($) - Canadian Dollar</option>
                      <option value="AUD" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">AUD ($) - Australian Dollar</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    {t('password')} (min 6 characters)
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all font-medium placeholder-slate-400 dark:placeholder-slate-600"
                      placeholder="Choose secure password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 font-bold text-white text-sm transition-all shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 active:scale-[0.99]"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        <span>{t('creatingAccount')}</span>
                      </>
                    ) : (
                      <>
                        <span>{t('createAccountBtn')}</span>
                        <KeyRound className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </div>

                <div className="pt-2 text-center text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800/80">
                  {t('alreadyHaveAccount')}{' '}
                  <button
                    type="button"
                    onClick={() => {
                      clearMessages();
                      setIdentifier(email);
                      setMode('LOGIN');
                    }}
                    className="font-bold text-cyan-600 dark:text-cyan-400 hover:text-cyan-500 dark:hover:text-cyan-300 cursor-pointer transition-colors"
                  >
                    {t('signInBtn')}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ================= MODE: VERIFY OTP ================= */}
          {mode === 'VERIFY_OTP' && (
            <form onSubmit={handleVerifyOtpSubmit} className="space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                    {t('verifyOtpTitle')}
                  </h1>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30">
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-ping" />
                    Real-time
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                  {t('verifyOtpSubtitle', { email: pendingEmail || email || identifier })}
                </p>

                {/* Sender badge & Gmail shortcut */}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                    {t('fromPocketPilotSender')}
                  </span>
                  {(pendingEmail || email || identifier).toLowerCase().includes('@gmail.com') && (
                    <a
                      href="https://mail.google.com/mail/u/0/#search/PocketPilot"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 bg-red-50 dark:bg-red-500/10 hover:bg-red-100 dark:hover:bg-red-500/20 px-2.5 py-1 rounded-lg border border-red-200 dark:border-red-500/20 transition-all font-semibold"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>{t('checkGmailInbox')}</span>
                      <ArrowRight className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>

              {/* Real-time Email Dispatch Monitor from pocketpilot@gmail.com */}
              {(latestDispatchedEmail || devOtp) && (
                <div className="p-3.5 rounded-2xl bg-gradient-to-br from-cyan-50 via-sky-50 to-blue-50 dark:from-slate-800/95 dark:via-slate-850 dark:to-cyan-950/70 border-2 border-cyan-400 dark:border-cyan-500/50 shadow-md animate-in fade-in">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-cyan-200 dark:border-cyan-800/70 text-[11px]">
                    <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                      </span>
                      <span>Dispatched from pocketpilot@gmail.com</span>
                    </div>
                    <span className="font-mono text-[10px] text-cyan-800 dark:text-cyan-300 bg-cyan-100 dark:bg-cyan-900/60 px-2 py-0.5 rounded-full font-bold">
                      Real-time
                    </span>
                  </div>

                  <div className="text-[11px] space-y-1 mb-2.5 text-slate-700 dark:text-slate-300">
                    <div className="flex justify-between">
                      <span className="text-slate-500">To:</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">{latestDispatchedEmail?.recipient || pendingEmail || email}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Subject:</span>
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[200px]">
                        {latestDispatchedEmail?.subject || `🔐 PocketPilot Verification Code: ${devOtp}`}
                      </span>
                    </div>
                  </div>

                  <div className="bg-white/80 dark:bg-slate-900/80 rounded-xl p-3 border border-cyan-300 dark:border-cyan-600/40 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Verification Code
                      </div>
                      <div className="font-mono text-2xl font-black text-cyan-600 dark:text-cyan-400 tracking-[0.2em]">
                        {latestDispatchedEmail?.otpCode || devOtp}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOtpCode(latestDispatchedEmail?.otpCode || devOtp)}
                      className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-sky-600 hover:from-cyan-500 hover:to-sky-500 text-white font-bold text-xs shadow transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>⚡ Auto-Fill</span>
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  6-Digit OTP Code
                </label>
                <div className="relative">
                  <KeyRound className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={otpCode}
                    onChange={e => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    className="w-full pl-10 pr-3.5 py-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-center text-2xl tracking-[0.4em] font-black focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all placeholder-slate-400 dark:placeholder-slate-700"
                    placeholder="••••••"
                  />
                </div>
                <div className="flex items-center justify-between mt-2 text-xs">
                  <span className="text-slate-500">{t('otpExpiryNotice')}</span>
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={resendCooldown > 0}
                    className="text-cyan-600 dark:text-cyan-400 hover:text-cyan-500 dark:hover:text-cyan-300 font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    {resendCooldown > 0 ? `${t('resendCodeBtn')} (${resendCooldown}s)` : t('resendCodeBtn')}
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting || otpCode.length !== 6}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-600 to-sky-600 hover:from-cyan-500 hover:to-sky-500 font-bold text-white text-sm transition-all shadow-md shadow-cyan-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 active:scale-[0.99]"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>{t('verifyingCode')}</span>
                    </>
                  ) : (
                    <>
                      <span>{t('verifyOtpBtn')}</span>
                      <ShieldCheck className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>

              <div className="pt-2 text-center text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800/80">
                <button
                  type="button"
                  onClick={() => {
                    clearMessages();
                    setMode('LOGIN');
                  }}
                  className="font-bold text-cyan-600 dark:text-cyan-400 hover:text-cyan-500 dark:hover:text-cyan-300 cursor-pointer transition-colors"
                >
                  {t('backToSignIn')}
                </button>
              </div>
            </form>
          )}

          {/* ================= MODE: FORGOT PASSWORD ================= */}
          {mode === 'FORGOT_PASSWORD' && (
            <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
              <div>
                <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                  {t('forgotPasswordTitle')}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {t('forgotPasswordSubtitle')}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  {t('emailOrUsername')}
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={e => setIdentifier(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all font-medium placeholder-slate-400 dark:placeholder-slate-600"
                    placeholder="divyaam2008@gmail.com"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 via-sky-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 font-bold text-white text-sm transition-all shadow-md shadow-indigo-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 active:scale-[0.99]"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>{t('sendingCode')}</span>
                    </>
                  ) : (
                    <>
                      <span>{t('sendRecoveryCodeBtn')}</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>

              <div className="pt-2 text-center text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800/80">
                <button
                  type="button"
                  onClick={() => {
                    clearMessages();
                    setMode('LOGIN');
                  }}
                  className="font-bold text-cyan-600 dark:text-cyan-400 hover:text-cyan-500 dark:hover:text-cyan-300 cursor-pointer transition-colors"
                >
                  {t('backToSignIn')}
                </button>
              </div>
            </form>
          )}

          {/* ================= MODE: RESET PASSWORD ================= */}
          {mode === 'RESET_PASSWORD' && (
            <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
              <div>
                <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                  {t('resetPasswordTitle')}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {t('resetPasswordSubtitle')}
                </p>
                <div className="mt-2 text-xs font-mono text-cyan-700 dark:text-cyan-300">
                  Target: {pendingEmail || identifier || email}
                </div>
              </div>

              {/* Real-time Email Dispatch Monitor from pocketpilot@gmail.com */}
              {(latestDispatchedEmail || devOtp) && (
                <div className="p-3.5 rounded-2xl bg-gradient-to-br from-cyan-50 via-sky-50 to-blue-50 dark:from-slate-800/95 dark:via-slate-850 dark:to-cyan-950/70 border-2 border-cyan-400 dark:border-cyan-500/50 shadow-md animate-in fade-in">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-cyan-200 dark:border-cyan-800/70 text-[11px]">
                    <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                      </span>
                      <span>Dispatched from pocketpilot@gmail.com</span>
                    </div>
                    <span className="font-mono text-[10px] text-cyan-800 dark:text-cyan-300 bg-cyan-100 dark:bg-cyan-900/60 px-2 py-0.5 rounded-full font-bold">
                      Password Reset
                    </span>
                  </div>

                  <div className="bg-white/80 dark:bg-slate-900/80 rounded-xl p-3 border border-cyan-300 dark:border-cyan-600/40 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Recovery Code
                      </div>
                      <div className="font-mono text-2xl font-black text-cyan-600 dark:text-cyan-400 tracking-[0.2em]">
                        {latestDispatchedEmail?.otpCode || devOtp}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOtpCode(latestDispatchedEmail?.otpCode || devOtp)}
                      className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-sky-600 hover:from-cyan-500 hover:to-sky-500 text-white font-bold text-xs shadow transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>⚡ Auto-Fill</span>
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  6-Digit Recovery Code
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={otpCode}
                  onChange={e => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  className="w-full py-2.5 px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-center text-xl tracking-[0.3em] font-bold focus:outline-none focus:border-cyan-500"
                  placeholder="••••••"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  {t('newPassword')}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  className="w-full py-2.5 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-cyan-500 placeholder-slate-400 dark:placeholder-slate-600"
                  placeholder="Enter new secure password"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  {t('confirmNewPassword')}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  className="w-full py-2.5 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-cyan-500 placeholder-slate-400 dark:placeholder-slate-600"
                  placeholder="Confirm new password"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting || otpCode.length !== 6 || newPassword.length < 6}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 font-bold text-white text-sm transition-all shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 active:scale-[0.99]"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>{t('saving')}</span>
                    </>
                  ) : (
                    <>
                      <span>{t('saveNewPasswordBtn')}</span>
                      <ShieldCheck className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>

              <div className="pt-2 text-center text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800/80">
                <button
                  type="button"
                  onClick={() => {
                    clearMessages();
                    setMode('LOGIN');
                  }}
                  className="font-bold text-cyan-600 dark:text-cyan-400 hover:text-cyan-500 dark:hover:text-cyan-300 cursor-pointer transition-colors"
                >
                  {t('backToSignIn')}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>



      {/* Footer */}
      <footer className="relative z-20 w-full max-w-6xl mx-auto px-4 py-4 text-center text-xs text-slate-500">
        PocketPilot &copy; {new Date().getFullYear()} • Free-First Personal Finance Platform • Official Sender: pocketpilot@gmail.com
      </footer>
    </div>
  );
};
