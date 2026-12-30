import { useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  FileText,
  Globe,
  Layers,
  Lightbulb,
  ListChecks,
  Loader2,
  RefreshCw,
  Tag,
  Trash2,
  Type,
  Youtube,
} from 'lucide-react';
import type { SummaryLength, SummaryResult } from '../types';

interface SummaryDashboardProps {
  result: SummaryResult;
  isRegenerating: boolean;
  onCopy: () => void;
  onDownloadTxt: () => Promise<void>;
  onDownloadPdf: () => Promise<void>;
  onRegenerate: (length?: SummaryLength) => void;
  onClear: () => void;
}

const SOURCE_META = {
  youtube: { label: 'YouTube Video', icon: Youtube, badge: 'bg-red-50 text-red-700 ring-red-200 dark:bg-red-950/50 dark:text-red-300 dark:ring-red-900/60' },
  url: { label: 'Website Article', icon: Globe, badge: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:ring-sky-900/60' },
  text: { label: 'Plain Text', icon: Type, badge: 'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:ring-indigo-900/60' },
  pdf: { label: 'PDF Document', icon: FileText, badge: 'bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:ring-blue-900/60' },
};

const LENGTH_CHOICES: SummaryLength[] = ['short', 'medium', 'detailed'];

export function SummaryDashboard({
  result,
  isRegenerating,
  onCopy,
  onDownloadTxt,
  onDownloadPdf,
  onRegenerate,
  onClear,
}: SummaryDashboardProps) {
  const [copied, setCopied] = useState(false);
  const [downloadingFormat, setDownloadingFormat] = useState<'txt' | 'pdf' | null>(null);

  const meta = SOURCE_META[result.source_type];
  const SourceIcon = meta.icon;

  const isExternalLink =
    (result.source_type === 'youtube' || result.source_type === 'url') &&
    Boolean(result.source_label && /^https?:\/\//i.test(result.source_label));

  const buildTimestampLink = (seconds: number): string | null => {
    if (result.source_type !== 'youtube' || !result.source_label) return null;
    try {
      const url = new URL(result.source_label);
      url.searchParams.set('t', String(Math.max(0, Math.floor(seconds))));
      return url.toString();
    } catch {
      return null;
    }
  };

  const handleCopyClick = () => {
    onCopy();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = async (format: 'txt' | 'pdf') => {
    setDownloadingFormat(format);
    try {
      if (format === 'txt') await onDownloadTxt();
      else await onDownloadPdf();
    } finally {
      setDownloadingFormat(null);
    }
  };

  const paragraphs = result.summary
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <section id="results" className="mx-auto mt-10 max-w-5xl animate-fade-up px-4 sm:px-6 lg:px-8">
      {/* Header Card */}
      <div className="rounded-3xl border border-blue-100 bg-white p-6 shadow-xl shadow-blue-900/5 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${meta.badge}`}>
                <SourceIcon className="h-3.5 w-3.5" />
                {meta.label}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <Clock className="h-3.5 w-3.5 text-blue-600 dark:text-sky-400" />
                {result.reading_time_minutes} min read
              </span>
              {result.time_saved_percent > 0 && (
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-900/60">
                  {result.time_saved_percent}% shorter
                </span>
              )}
            </div>

            <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              {result.title || 'Summary Results'}
            </h2>

            {result.source_label && (
              <div className="mt-2">
                {isExternalLink ? (
                  <a
                    href={result.source_label}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex max-w-full items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline sm:text-sm dark:text-sky-400"
                  >
                    <span className="truncate">{result.source_label}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                ) : (
                  <p className="truncate text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                    {result.source_label}
                  </p>
                )}
              </div>
            )}

            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {result.original_word_count > 0 ? (
                <>
                  {result.original_word_count.toLocaleString()} original words ({result.original_reading_time_minutes} min) &rarr;{' '}
                </>
              ) : (
                <>Direct AI video analysis &rarr;{' '}</>
              )}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {result.summary_word_count.toLocaleString()} summary words
              </span>
            </p>
          </div>

          {/* Summary Length Switcher */}
          <div className="shrink-0">
            <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              Summary Length
            </p>
            <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              {LENGTH_CHOICES.map((len) => {
                const active = result.summary_length === len;
                return (
                  <button
                    key={len}
                    type="button"
                    disabled={isRegenerating}
                    onClick={() => onRegenerate(len)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-all ${
                      active
                        ? 'bg-white text-blue-600 shadow-sm dark:bg-slate-900 dark:text-sky-400'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {len}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="mt-6 flex flex-wrap gap-2.5 border-t border-slate-100 pt-5 dark:border-slate-800">
          <button
            type="button"
            onClick={handleCopyClick}
            className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-bold text-indigo-700 shadow-xs transition-all hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-100 hover:shadow-sm dark:border-indigo-800/70 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? 'Copied!' : 'Copy Summary'}</span>
          </button>

          <button
            type="button"
            disabled={downloadingFormat !== null}
            onClick={() => handleDownload('txt')}
            className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm font-bold text-sky-700 shadow-xs transition-all hover:-translate-y-0.5 hover:border-sky-300 hover:bg-sky-100 hover:shadow-sm disabled:opacity-60 dark:border-sky-800/70 dark:bg-sky-950/50 dark:text-sky-300 dark:hover:bg-sky-900/60"
          >
            {downloadingFormat === 'txt' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span>Download as TXT</span>
          </button>

          <button
            type="button"
            disabled={downloadingFormat !== null}
            onClick={() => handleDownload('pdf')}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-500/25 ring-2 ring-blue-500/15 transition-all hover:-translate-y-0.5 hover:from-blue-700 hover:to-sky-600 hover:shadow-lg disabled:opacity-60"
          >
            {downloadingFormat === 'pdf' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
            <span>Download as PDF</span>
          </button>

          <button
            type="button"
            disabled={isRegenerating}
            onClick={() => onRegenerate(result.summary_length)}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-700 shadow-xs transition-all hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-emerald-100 hover:shadow-sm disabled:opacity-60 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
          >
            <RefreshCw className={`h-4 w-4 ${isRegenerating ? 'animate-spin' : ''}`} />
            <span>Generate Again</span>
          </button>

          <button
            type="button"
            onClick={onClear}
            className="ml-auto inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50/80 px-4 py-2.5 text-sm font-bold text-red-600 shadow-xs transition-all hover:-translate-y-0.5 hover:border-red-300 hover:bg-red-100 hover:shadow-sm dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-950/70"
          >
            <Trash2 className="h-4 w-4" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* AI Summary Card */}
        <article className="rounded-3xl border border-blue-100 bg-white p-6 shadow-sm lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-900/50 dark:text-sky-400">
              <BookOpen className="h-5 w-5" />
            </div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              AI-Generated Summary
            </h3>
          </div>
          <div className="mt-4 space-y-4 text-[15px] leading-7 text-slate-700 dark:text-slate-300">
            {paragraphs.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>
        </article>

        {/* Key Takeaways Card */}
        <aside className="rounded-3xl border border-blue-200/80 bg-gradient-to-br from-blue-50 via-white to-sky-50 p-6 shadow-sm dark:border-blue-900/60 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/40">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-900/50 dark:text-sky-300">
              <Lightbulb className="h-5 w-5" />
            </div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Key Takeaways
            </h3>
          </div>
          <ul className="mt-4 space-y-3">
            {result.key_takeaways.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-sky-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      {/* Important Points + Keywords */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-900/50 dark:text-indigo-300">
              <ListChecks className="h-5 w-5" />
            </div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Important Points
            </h3>
          </div>
          <ul className="mt-4 space-y-2.5">
            {result.important_points.map((pt, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 rounded-2xl bg-slate-50/80 px-4 py-3 text-sm leading-relaxed text-slate-700 dark:bg-slate-800/60 dark:text-slate-200"
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-white dark:bg-sky-500">
                  {idx + 1}
                </span>
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-100 text-cyan-700 dark:bg-cyan-900/50 dark:text-cyan-300">
              <Tag className="h-5 w-5" />
            </div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Important Keywords
            </h3>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {result.keywords.map((kw, idx) => (
              <span
                key={idx}
                className="rounded-full border border-blue-200/80 bg-blue-50/70 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-sky-300"
              >
                {kw}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* YouTube Timestamps */}
      {result.timestamps && result.timestamps.length > 0 && (
        <div className="mt-6 rounded-3xl border border-red-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-400">
              <Youtube className="h-5 w-5" />
            </div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Video Timestamps
            </h3>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {result.timestamps.map((ts, idx) => {
              const href = buildTimestampLink(ts.seconds);
              const content = (
                <>
                  <span className="shrink-0 rounded-lg bg-red-50 px-2.5 py-1 font-mono text-xs font-bold text-red-600 dark:bg-red-950/60 dark:text-red-300">
                    {ts.time}
                  </span>
                  <span className="text-sm leading-snug text-slate-700 dark:text-slate-200">{ts.topic}</span>
                </>
              );
              return href ? (
                <a
                  key={idx}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3 transition-all hover:border-red-200 hover:bg-red-50/40 dark:border-slate-800 dark:bg-slate-800/60 dark:hover:border-red-900/60"
                >
                  {content}
                </a>
              ) : (
                <div
                  key={idx}
                  className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/60"
                >
                  {content}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Section-Wise Summaries (PDF / Multi-section) */}
      {result.sections && result.sections.length > 0 && (
        <div className="mt-6 rounded-3xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-900/50 dark:text-sky-400">
              <Layers className="h-5 w-5" />
            </div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Chapter &amp; Section-Wise Breakdown
            </h3>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {result.sections.map((sec, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <h4 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {sec.heading}
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {sec.summary}
                </p>
                {sec.key_points && sec.key_points.length > 0 && (
                  <ul className="mt-3 space-y-1.5">
                    {sec.key_points.map((kp, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500 dark:bg-sky-400" />
                        <span>{kp}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Key Concepts & Definitions (PDF / Educational) */}
      {result.definitions && result.definitions.length > 0 && (
        <div className="mt-6 rounded-3xl border border-blue-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
              <BookOpen className="h-5 w-5" />
            </div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Key Concepts &amp; Definitions
            </h3>
          </div>
          <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {result.definitions.map((item, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <dt className="text-sm font-bold text-blue-700 dark:text-sky-400">{item.term}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {item.definition}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  );
}
