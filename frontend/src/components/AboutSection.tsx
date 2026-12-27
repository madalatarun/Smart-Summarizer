import { Cpu, Database, Lock, Workflow } from 'lucide-react';

export function AboutSection() {
  const pillars = [
    {
      icon: Workflow,
      title: 'Clean Extraction Pipeline',
      text: 'YouTube Transcript API, BeautifulSoup main-content extraction, and PyMuPDF document parsing isolate meaningful information before AI sees a single word.',
    },
    {
      icon: Cpu,
      title: 'Structured Gemini AI',
      text: 'Every response uses strict JSON schema generation via Google Gemini API to return consistent summaries, bullet points, takeaways, timestamps, and definitions.',
    },
    {
      icon: Database,
      title: 'Persistent History',
      text: 'Summaries are stored in SQLite via SQLAlchemy (ready to switch to PostgreSQL with a single environment variable) alongside guest browser sync.',
    },
    {
      icon: Lock,
      title: 'Secure by Design',
      text: 'API keys stay strictly in backend environment variables, passwords use bcrypt hashing, sessions use JWT tokens, and web fetching blocks private/internal IPs.',
    },
  ];

  return (
    <section id="about" className="border-t border-blue-100/80 bg-white py-20 dark:border-slate-800 dark:bg-slate-950/60">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2">
          <div>
            <span className="inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-sky-300">
              About SmartSummarizer
            </span>
            <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
              Built for clarity, accuracy, and speed
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-300">
              Information overload slows down learning and decision-making. SmartSummarizer combines
              production-grade content extraction with Google Gemini AI so students, researchers,
              developers, and teams can absorb the essence of long videos, web articles, PDFs, and
              notes in seconds—without losing factual accuracy.
            </p>
            <div className="mt-6 flex flex-wrap gap-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900">
                React + TypeScript
              </span>
              <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900">
                Tailwind CSS
              </span>
              <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900">
                Python FastAPI
              </span>
              <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900">
                Google Gemini API
              </span>
              <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900">
                SQLite / PostgreSQL
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {pillars.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-blue-100/80 bg-[#f8fbff] p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-900/50 dark:text-sky-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.text}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
