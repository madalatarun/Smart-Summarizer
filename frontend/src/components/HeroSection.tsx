import { AlertTriangle, CheckCircle2, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import type { HealthStatus } from '../types';

interface HeroSectionProps {
  health: HealthStatus | null;
}

export function HeroSection({ health }: HeroSectionProps) {
  return (
    <section id="home" className="hero-grid relative overflow-hidden pt-12 pb-8 sm:pt-16 sm:pb-12">
      <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-blue-700 shadow-sm dark:border-blue-800/70 dark:bg-slate-900/90 dark:text-sky-300">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Powered by Google Gemini AI</span>
        </div>

        <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl dark:text-white">
          Understand More.{' '}
          <span className="bg-gradient-to-r from-blue-600 via-sky-500 to-blue-700 bg-clip-text text-transparent dark:from-sky-400 dark:via-blue-400 dark:to-sky-300">
            Read Less.
          </span>
        </h1>

        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
          Turn lengthy videos, articles, PDFs, and text into meaningful summaries within seconds.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Zap className="h-4 w-4 text-blue-600 dark:text-sky-400" />
            Structured takeaways &amp; keywords
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-blue-600 dark:text-sky-400" />
            Grounded in source facts only
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-sky-400" />
            API keys protected server-side
          </span>
        </div>

        {health && !health.gemini_configured && (
          <div className="mx-auto mt-6 flex max-w-2xl items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-left text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-semibold">Backend AI key not configured yet</p>
              <p className="mt-0.5 text-xs leading-relaxed text-amber-800 dark:text-amber-300/90">
                Add your Google Gemini API key as <code className="rounded bg-amber-100 px-1 py-0.5 font-mono dark:bg-amber-900/60">GEMINI_API_KEY</code> in{' '}
                <code className="rounded bg-amber-100 px-1 py-0.5 font-mono dark:bg-amber-900/60">backend/.env</code> and restart the backend server to enable live AI summarization.
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
