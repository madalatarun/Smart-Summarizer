import { Sparkles } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-slate-200/80 bg-white py-10 dark:border-slate-800 dark:bg-[#0b1120]">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-sky-500 text-white">
            <Sparkles className="h-4 w-4" />
          </div>
          <span className="font-display text-base font-bold text-slate-900 dark:text-white">
            Smart<span className="text-blue-600 dark:text-sky-400">Summarizer</span>
          </span>
        </div>

        <nav className="flex flex-wrap items-center justify-center gap-6 text-xs font-medium text-slate-500 dark:text-slate-400">
          <a href="#home" className="hover:text-blue-600 dark:hover:text-sky-400">Home</a>
          <a href="#features" className="hover:text-blue-600 dark:hover:text-sky-400">Features</a>
          <a href="#about" className="hover:text-blue-600 dark:hover:text-sky-400">About</a>
        </nav>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          &copy; {new Date().getFullYear()} SmartSummarizer. Powered by Google Gemini AI.
        </p>
      </div>
    </footer>
  );
}
