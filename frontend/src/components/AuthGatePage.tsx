import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  FileText,
  Globe,
  Loader2,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Type,
  Youtube,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

interface AuthGatePageProps {
  onSuccess: (message: string) => void;
}

const HIGHLIGHTS = [
  {
    icon: Youtube,
    title: 'YouTube Videos',
    text: 'Summaries & clickable topic timestamps — even for long replays.',
    accent: 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400',
  },
  {
    icon: Globe,
    title: 'Website Articles',
    text: 'Clean distraction-free summaries with ads & clutter removed.',
    accent: 'bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400',
  },
  {
    icon: FileText,
    title: 'PDF Documents',
    text: 'Section-wise breakdowns, key concepts, and PDF/TXT exports.',
    accent: 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-sky-400',
  },
  {
    icon: Type,
    title: 'Plain Text & Notes',
    text: 'Simple-English summaries, takeaways, and highlighted keywords.',
    accent: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300',
  },
];

export function AuthGatePage({ onSuccess }: AuthGatePageProps) {
  const { login, register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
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
        onSuccess('Welcome back! Your workspace is ready.');
      } else {
        await register(name.trim(), email.trim(), password);
        onSuccess('Account created! Welcome to SmartSummarizer.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="hero-grid flex min-h-screen flex-col">
      {/* Minimal Top Bar */}
      <header className="border-b border-blue-100/70 bg-white/80 backdrop-blur-md dark:border-slate-800 dark:bg-[#0b1120]/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-sm shadow-blue-500/30">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="flex flex-col leading-none">
              <span className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                Smart<span className="text-blue-600 dark:text-sky-400">Summarizer</span>
              </span>
              <span className="text-[10px] font-medium tracking-wider text-slate-500 uppercase dark:text-slate-400">
                AI Content Simplifier
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Auth Gate Content */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid w-full grid-cols-1 items-center gap-10 lg:grid-cols-12">
          {/* Left: Product Intro */}
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-blue-700 shadow-sm dark:border-blue-800/70 dark:bg-slate-900/90 dark:text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Powered by Google Gemini AI</span>
            </div>

            <h1 className="font-display text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
              Understand More.{' '}
              <span className="bg-gradient-to-r from-blue-600 via-sky-500 to-blue-700 bg-clip-text text-transparent dark:from-sky-400 dark:via-blue-400 dark:to-sky-300">
                Read Less.
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
              Sign up or log in to turn lengthy YouTube videos, articles, PDFs, and notes into clear,
              accurate summaries — saved privately to your account.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3 rounded-2xl border border-blue-100/80 bg-white/85 p-4 shadow-sm backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/80"
                  >
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.accent}`}>
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {item.title}
                      </h2>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {item.text}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-sky-400" />
              Secure JWT authentication &middot; Private summary history &middot; Server-side AI keys
            </p>
          </div>

          {/* Right: Sign Up / Login Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-blue-100 bg-white p-6 shadow-xl shadow-blue-900/8 sm:p-8 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/40">
              {/* Tab Switcher */}
              <div className="grid grid-cols-2 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode('register');
                  }}
                  className={`rounded-xl py-2.5 text-sm font-semibold transition-all ${
                    mode === 'register'
                      ? 'bg-white text-blue-600 shadow-sm dark:bg-slate-900 dark:text-sky-400'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  Sign Up
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode('login');
                  }}
                  className={`rounded-xl py-2.5 text-sm font-semibold transition-all ${
                    mode === 'login'
                      ? 'bg-white text-blue-600 shadow-sm dark:bg-slate-900 dark:text-sky-400'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  Login
                </button>
              </div>

              <div className="mt-5">
                <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  {mode === 'register' ? 'Create your account' : 'Welcome back'}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {mode === 'register'
                    ? 'Get instant access to all 4 AI summarizers.'
                    : 'Sign in to continue summarizing and access your history.'}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                {mode === 'register' && (
                  <div>
                    <label htmlFor="gate-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Full Name
                    </label>
                    <input
                      id="gate-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Johnson"
                      autoComplete="name"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-sky-400"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="gate-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Email Address
                  </label>
                  <input
                    id="gate-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-sky-400"
                  />
                </div>

                <div>
                  <label htmlFor="gate-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Password
                  </label>
                  <input
                    id="gate-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-sky-400"
                  />
                </div>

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
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 px-4 py-3 text-sm font-bold text-white shadow-md shadow-blue-500/25 transition-all hover:from-blue-700 hover:to-sky-600 disabled:opacity-70"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{mode === 'register' ? 'Sign Up & Enter App' : 'Login & Continue'}</span>
                </button>
              </form>

              <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
                {mode === 'register' ? 'Already have an account?' : 'New to SmartSummarizer?'}{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode(mode === 'register' ? 'login' : 'register');
                  }}
                  className="font-semibold text-blue-600 hover:underline dark:text-sky-400"
                >
                  {mode === 'register' ? 'Login' : 'Create an account'}
                </button>
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
