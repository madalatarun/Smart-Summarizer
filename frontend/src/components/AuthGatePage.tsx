import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { requestPasswordReset, resetPassword } from '../lib/api';
import { getRememberedEmail, hasSignedUpBefore, markHasSignedUp } from '../lib/storage';

type AuthViewMode = 'login' | 'register' | 'forgot' | 'reset';

interface AuthGatePageProps {
  onSuccess: (message: string) => void;
}

interface PasswordInputProps {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete: string;
  labelRight?: React.ReactNode;
}

function PasswordField({
  id,
  name,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  labelRight,
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
          {label}
        </label>
        {labelRight}
      </div>
      <div className="relative mt-1">
        <input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-11 pl-3.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-sky-400"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          title={visible ? 'Hide password' : 'Show password'}
          className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

export function AuthGatePage({ onSuccess }: AuthGatePageProps) {
  const { login, register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [isReturningUser, setIsReturningUser] = useState<boolean>(() => hasSignedUpBefore());
  const [mode, setMode] = useState<AuthViewMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState<string>(() => getRememberedEmail());
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Detect ?reset_token=... when user clicks the reset link from their email
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const token = params.get('reset_token');
    if (token && token.trim()) {
      setResetToken(token.trim());
      setMode('reset');
      setError(null);
      setSuccessMessage('Enter a new password below to finish resetting your account.');
    }
  }, []);

  const clearResetTokenFromUrl = () => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (url.searchParams.has('reset_token')) {
      url.searchParams.delete('reset_token');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  };

  const switchMode = (nextMode: AuthViewMode) => {
    setError(null);
    setSuccessMessage(null);
    setMode(nextMode);
    if (nextMode === 'login' || nextMode === 'register') {
      setResetToken(null);
      setResetCode('');
      setConfirmPassword('');
      clearResetTokenFromUrl();
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (mode === 'forgot') {
      if (!email.includes('@')) {
        return setError('Please enter a valid email address.');
      }
      setSubmitting(true);
      try {
        const res = await requestPasswordReset(email.trim());
        setResetToken(null);
        setMode('reset');
        setSuccessMessage(res.message);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not send reset email.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'reset') {
      if (!resetToken && !email.includes('@')) {
        return setError('Please enter the email address for your account.');
      }
      if (!resetToken && resetCode.trim().length !== 6) {
        return setError('Please enter the 6-digit verification code sent to your email.');
      }
      if (password.length < 8) {
        return setError('New password must be at least 8 characters long.');
      }
      if (password !== confirmPassword) {
        return setError('Passwords do not match.');
      }
      setSubmitting(true);
      try {
        const res = await resetPassword({
          email: resetToken ? undefined : email.trim(),
          token: resetToken || undefined,
          code: resetToken ? undefined : resetCode.trim(),
          new_password: password,
        });
        setPassword('');
        setConfirmPassword('');
        setResetCode('');
        setResetToken(null);
        clearResetTokenFromUrl();
        setMode('login');
        setSuccessMessage(res.message);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not reset password.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'register' && name.trim().length < 2) {
      return setError('Please enter your full name (at least 2 characters).');
    }
    if (!email.includes('@')) {
      return setError('Please enter a valid email address.');
    }
    if (mode === 'register' && password.length < 8) {
      return setError('Password must be at least 8 characters long.');
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
        markHasSignedUp(email);
        setIsReturningUser(true);
        onSuccess('Welcome back! Your SmartSummarizer workspace is ready.');
      } else {
        await register(name.trim(), email.trim(), password);
        markHasSignedUp(email);
        setIsReturningUser(true);
        setName('');
        setPassword('');
        setMode('login');
        setSuccessMessage('Account created successfully! Please log in to continue.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const subtitle =
    mode === 'forgot'
      ? 'Enter your email to receive a reset code and link'
      : mode === 'reset'
        ? resetToken
          ? 'Choose a strong new password for your account'
          : 'Enter the 6-digit code from your email and a new password'
        : isReturningUser && mode === 'login'
          ? 'Welcome back — log in to continue'
          : 'Sign in or create an account to continue';

  return (
    <div className="hero-grid flex min-h-screen flex-col items-center justify-center px-4 py-10">
      {/* Theme Toggle */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        className="fixed top-4 right-4 flex h-10 w-10 items-center justify-center rounded-xl border border-blue-200 bg-white text-slate-700 shadow-sm transition-all hover:border-blue-400 hover:bg-blue-50 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      {/* Pure Login / Sign Up / Forgot / Reset Card */}
      <div className="w-full max-w-md rounded-3xl border border-blue-100 bg-white p-7 shadow-2xl shadow-blue-900/10 sm:p-8 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/50">
        {/* Brand */}
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-lg shadow-blue-500/30">
            <Sparkles className="h-6 w-6" />
          </div>
          <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Smart<span className="text-blue-600 dark:text-sky-400">Summarizer</span>
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>

        {/* Show Login/Sign Up switcher only for first-time users (returning users see Login only) */}
        {((mode === 'login' && !isReturningUser) || mode === 'register') && (
          <div className="mt-6 grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1.5 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`rounded-xl py-2.5 text-sm font-bold transition-all ${
                mode === 'login'
                  ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow-md shadow-blue-500/25'
                  : 'text-slate-600 hover:bg-white/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700/60'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`rounded-xl py-2.5 text-sm font-bold transition-all ${
                mode === 'register'
                  ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow-md shadow-blue-500/25'
                  : 'text-slate-600 hover:bg-white/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700/60'
              }`}
            >
              Sign Up
            </button>
          </div>
        )}

        {/* Back to Login Header (shown on forgot & reset views) */}
        {(mode === 'forgot' || mode === 'reset') && (
          <div className="mt-6 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {mode === 'forgot' ? 'Forgot Password' : 'Reset Password'}
            </h2>
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-sky-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Login
            </button>
          </div>
        )}

        <form method="post" action="#" onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="gate-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Full Name
              </label>
              <input
                id="gate-name"
                name="name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Johnson"
                autoComplete="name"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-sky-400"
              />
            </div>
          )}

          {mode !== 'reset' || !resetToken ? (
            <div>
              <label htmlFor="gate-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Email Address
              </label>
              <div className="relative mt-1">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="gate-email"
                  name={mode === 'login' ? 'username' : 'email'}
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete={mode === 'login' ? 'username' : 'email'}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-3.5 pl-10 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-sky-400"
                />
              </div>
            </div>
          ) : null}

          {mode === 'reset' && !resetToken && (
            <div>
              <label htmlFor="gate-code" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                6-Digit Reset Code
              </label>
              <input
                id="gate-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-center font-mono text-base font-bold tracking-[0.4em] text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-sky-400"
              />
            </div>
          )}

          {(mode === 'login' || mode === 'register') && (
            <PasswordField
              id="gate-password"
              name="password"
              label="Password"
              value={password}
              onChange={setPassword}
              placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              labelRight={
                mode === 'login' ? (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs font-semibold text-blue-600 hover:underline dark:text-sky-400"
                  >
                    Forgot password?
                  </button>
                ) : undefined
              }
            />
          )}

          {mode === 'reset' && (
            <>
              <PasswordField
                id="gate-new-password"
                name="new-password"
                label="New Password"
                value={password}
                onChange={setPassword}
                placeholder="Minimum 8 characters"
                autoComplete="new-password"
              />
              <PasswordField
                id="gate-confirm-password"
                name="confirm-password"
                label="Confirm New Password"
                value={confirmPassword}
                onChange={setConfirmPassword}
                placeholder="Re-enter your new password"
                autoComplete="new-password"
              />
            </>
          )}

          {successMessage && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-blue-500/30 ring-2 ring-blue-500/20 transition-all hover:-translate-y-0.5 hover:from-blue-700 hover:to-sky-600 hover:shadow-xl hover:shadow-blue-500/35 disabled:opacity-70"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {mode === 'login'
                ? 'Login'
                : mode === 'register'
                  ? 'Create Account'
                  : mode === 'forgot'
                    ? 'Send Reset Email'
                    : 'Reset Password'}
            </span>
          </button>
        </form>

        {(mode === 'login' || mode === 'register') && (
          <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
            {mode === 'login'
              ? isReturningUser
                ? 'New user?'
                : "Don't have an account?"
              : 'Already have an account?'}{' '}
            <button
              type="button"
              onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
              className="font-bold text-blue-600 hover:underline dark:text-sky-400"
            >
              {mode === 'login' ? 'Sign Up' : 'Login'}
            </button>
          </p>
        )}

        {mode === 'forgot' && (
          <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
            Already have a reset code?{' '}
            <button
              type="button"
              onClick={() => {
                setError(null);
                setSuccessMessage(null);
                setResetToken(null);
                setMode('reset');
              }}
              className="font-bold text-blue-600 hover:underline dark:text-sky-400"
            >
              Enter Code
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
