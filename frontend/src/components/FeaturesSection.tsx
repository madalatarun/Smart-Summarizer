import { FileText, Globe, Layers, ShieldCheck, Sparkles, Type, Youtube } from 'lucide-react';
import type { SourceType } from '../types';

interface FeaturesSectionProps {
  onTryFeature: (tab: SourceType) => void;
}

const FEATURES: {
  id: SourceType;
  title: string;
  description: string;
  bullets: string[];
  icon: typeof Youtube;
  accent: string;
}[] = [
  {
    id: 'youtube',
    title: 'YouTube Video Summarizer',
    description:
      'Skip hours of fluff. Paste any YouTube link to pull the real transcript and get crisp takeaways with clickable timestamps.',
    bullets: ['Automatic transcript extraction', 'Clickable topic timestamps', 'Graceful no-caption handling'],
    icon: Youtube,
    accent: 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400',
  },
  {
    id: 'url',
    title: 'Website URL Summarizer',
    description:
      'Turn cluttered blog posts and news articles into clean, distraction-free summaries free of ads, menus, and popups.',
    bullets: ['Smart main-content extraction', 'Removes ads & navigation noise', 'Built-in SSRF & URL safety checks'],
    icon: Globe,
    accent: 'bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400',
  },
  {
    id: 'text',
    title: 'Plain Text Summarizer',
    description:
      'Paste meeting notes, essays, or research excerpts and transform them into simple English with highlighted keywords.',
    bullets: ['Short, medium & detailed modes', 'Removes repetitive filler', 'Highlights core keywords'],
    icon: Type,
    accent: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400',
  },
  {
    id: 'pdf',
    title: 'PDF Document Summarizer',
    description:
      'Upload research papers, manuals, or reports to extract chapter-wise summaries, key concepts, and simple definitions.',
    bullets: ['PyMuPDF heading & TOC parsing', 'Section-wise structured breakdown', 'One-click PDF & TXT export'],
    icon: FileText,
    accent: 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400',
  },
];

export function FeaturesSection({ onTryFeature }: FeaturesSectionProps) {
  return (
    <section id="features" className="py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-sky-300">
            <Sparkles className="h-3.5 w-3.5" />
            Core Capabilities
          </span>
          <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            One platform for every kind of content
          </h2>
          <p className="mt-3 text-base text-slate-600 dark:text-slate-300">
            Purpose-built extractors paired with Google Gemini AI so every summary is accurate, structured, and easy to read.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.id}
                className="group flex flex-col justify-between rounded-3xl border border-blue-100/80 bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg hover:shadow-blue-900/5 sm:p-7 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-500/40"
              >
                <div>
                  <div className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl ${feat.accent}`}>
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="mt-5 font-display text-xl font-bold text-slate-900 dark:text-white">
                    {feat.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {feat.description}
                  </p>
                  <ul className="mt-4 space-y-2">
                    {feat.bullets.map((b) => (
                      <li key={b} className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-blue-500 dark:bg-sky-400" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6">
                  <button
                    type="button"
                    onClick={() => {
                      onTryFeature(feat.id);
                      document.getElementById('home')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="inline-flex items-center text-sm font-semibold text-blue-600 transition-colors hover:text-blue-700 dark:text-sky-400 dark:hover:text-sky-300"
                  >
                    Try {feat.title.replace(' Summarizer', '')} &rarr;
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 rounded-3xl border border-blue-100 bg-gradient-to-r from-blue-50 via-white to-sky-50 p-6 sm:grid-cols-3 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/30">
          <div className="flex items-start gap-3">
            <Layers className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-sky-400" />
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">Multi-Length Control</p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">Switch between Short, Medium, and Detailed anytime.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-sky-400" />
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">Privacy-First Backend</p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">Secrets stay on the FastAPI server—never in browser code.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-sky-400" />
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">Zero Hallucination Policy</p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">Structured prompts keep every summary faithful to your source.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
