import { useRef, useState, type DragEvent } from 'react';
import {
  AlertCircle,
  FileText,
  FileUp,
  Globe,
  Loader2,
  Lock,
  Sparkles,
  Type,
  X,
  Youtube,
} from 'lucide-react';
import type { LastInputPayload, SourceType, SummaryLength } from '../types';
import {
  validatePdfFile,
  validateTextContent,
  validateWebUrl,
  validateYouTubeUrl,
} from '../lib/validators';

interface SummarizerCardProps {
  activeTab: SourceType;
  onTabChange: (tab: SourceType) => void;
  summaryLength: SummaryLength;
  onLengthChange: (len: SummaryLength) => void;
  isLoading: boolean;
  isAuthenticated: boolean;
  progressStage: number;
  error: string | null;
  onClearError: () => void;
  onRequireAuth: (mode: 'login' | 'register', message?: string) => void;
  onSubmit: (payload: LastInputPayload) => void;
}

const TABS: { id: SourceType; label: string; icon: typeof Youtube; description: string }[] = [
  { id: 'youtube', label: 'YouTube Video', icon: Youtube, description: 'Extract & summarize video transcripts' },
  { id: 'url', label: 'Website URL', icon: Globe, description: 'Clean article reading & AI summary' },
  { id: 'text', label: 'Text', icon: Type, description: 'Paste articles, essays, or raw notes' },
  { id: 'pdf', label: 'PDF Upload', icon: FileUp, description: 'Section-wise summary & definitions' },
];

const LENGTH_OPTIONS: { id: SummaryLength; label: string; hint: string }[] = [
  { id: 'short', label: 'Short', hint: 'Quick overview' },
  { id: 'medium', label: 'Medium', hint: 'Balanced depth' },
  { id: 'detailed', label: 'Detailed', hint: 'Comprehensive' },
];

const STAGE_LABELS: Record<SourceType, string[]> = {
  youtube: ['Validating YouTube URL', 'Extracting video transcript & timestamps', 'Generating structured summary with Gemini AI'],
  url: ['Checking webpage accessibility', 'Extracting main readable article content', 'Generating structured summary with Gemini AI'],
  text: ['Cleaning & analyzing your text', 'Removing repetition and filler', 'Generating structured summary with Gemini AI'],
  pdf: ['Reading & validating PDF pages', 'Detecting sections and headings', 'Generating section-wise summary with Gemini AI'],
};

export function SummarizerCard({
  activeTab,
  onTabChange,
  summaryLength,
  onLengthChange,
  isLoading,
  isAuthenticated,
  progressStage,
  error,
  onClearError,
  onRequireAuth,
  onSubmit,
}: SummarizerCardProps) {
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [webUrl, setWebUrl] = useState('');
  const [textContent, setTextContent] = useState('');
  const [textTitle, setTextTitle] = useState('');
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const displayedError = localError || error;
  const wordCount = textContent.trim() ? textContent.trim().split(/\s+/).length : 0;

  const handleTabSwitch = (tab: SourceType) => {
    setLocalError(null);
    onClearError();
    onTabChange(tab);
  };

  const handleFileSelected = (file: File | null) => {
    setLocalError(null);
    onClearError();
    if (!file) {
      setPdfFile(null);
      return;
    }
    const err = validatePdfFile(file);
    if (err) {
      setLocalError(err);
      setPdfFile(null);
      return;
    }
    setPdfFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] || null;
    handleFileSelected(file);
  };

  const handleGenerate = () => {
    setLocalError(null);
    onClearError();

    if (!isAuthenticated) {
      // If the user already entered valid content, pass it so summarization runs right after auth.
      if (activeTab === 'youtube' && !validateYouTubeUrl(youtubeUrl)) {
        onSubmit({ sourceType: 'youtube', youtubeUrl: youtubeUrl.trim() });
        return;
      }
      if (activeTab === 'url' && !validateWebUrl(webUrl)) {
        onSubmit({ sourceType: 'url', webUrl: webUrl.trim() });
        return;
      }
      if (activeTab === 'text' && !validateTextContent(textContent)) {
        onSubmit({ sourceType: 'text', text: textContent.trim(), textTitle: textTitle.trim() });
        return;
      }
      if (activeTab === 'pdf' && !validatePdfFile(pdfFile)) {
        onSubmit({ sourceType: 'pdf', pdfFile });
        return;
      }
      onRequireAuth('register', 'Please sign up or log in to start generating AI summaries.');
      return;
    }

    if (activeTab === 'youtube') {
      const err = validateYouTubeUrl(youtubeUrl);
      if (err) return setLocalError(err);
      onSubmit({ sourceType: 'youtube', youtubeUrl: youtubeUrl.trim() });
      return;
    }

    if (activeTab === 'url') {
      const err = validateWebUrl(webUrl);
      if (err) return setLocalError(err);
      onSubmit({ sourceType: 'url', webUrl: webUrl.trim() });
      return;
    }

    if (activeTab === 'text') {
      const err = validateTextContent(textContent);
      if (err) return setLocalError(err);
      onSubmit({ sourceType: 'text', text: textContent.trim(), textTitle: textTitle.trim() });
      return;
    }

    const err = validatePdfFile(pdfFile);
    if (err) return setLocalError(err);
    onSubmit({ sourceType: 'pdf', pdfFile });
  };

  const stages = STAGE_LABELS[activeTab];

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
      <div className="overflow-hidden rounded-3xl border border-blue-100 bg-white shadow-xl shadow-blue-900/5 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/30">
        {/* Source Type Tabs */}
        <div
          className="grid grid-cols-2 border-b border-slate-100 bg-slate-50/70 p-2 sm:grid-cols-4 sm:gap-2 dark:border-slate-800 dark:bg-slate-950/60"
          role="tablist"
          aria-label="Content source type"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                disabled={isLoading}
                onClick={() => handleTabSwitch(tab.id)}
                className={`flex items-center justify-center gap-2 rounded-2xl px-3 py-3 text-sm font-bold transition-all ${
                  active
                    ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow-md shadow-blue-500/30 ring-2 ring-blue-500/20 dark:from-sky-500 dark:to-blue-600'
                    : 'border border-slate-200/70 bg-white/80 text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:border-sky-500/50 dark:hover:bg-slate-800 dark:hover:text-sky-300'
                } disabled:opacity-60`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Input Body */}
        <div className="p-5 sm:p-7">
          {activeTab === 'youtube' && (
            <div className="space-y-3">
              <label htmlFor="youtube-input" className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
                YouTube Video URL
              </label>
              <div className="relative">
                <Youtube className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-red-500" />
                <input
                  id="youtube-input"
                  type="url"
                  value={youtubeUrl}
                  onChange={(e) => {
                    setYoutubeUrl(e.target.value);
                    setLocalError(null);
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && !isLoading && handleGenerate()}
                  placeholder="https://www.youtube.com/watch?v=..."
                  disabled={isLoading}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 py-4 pr-10 pl-12 text-sm text-slate-900 placeholder-slate-400 transition-all focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10 sm:text-base dark:border-slate-700 dark:bg-slate-950/60 dark:text-white dark:focus:border-sky-400 dark:focus:bg-slate-950"
                />
                {youtubeUrl && !isLoading && (
                  <button
                    type="button"
                    onClick={() => setYoutubeUrl('')}
                    aria-label="Clear URL"
                    className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Supports standard watch links, <code className="font-mono">youtu.be</code>, Shorts, and Live replays with available captions/transcripts.
              </p>
            </div>
          )}

          {activeTab === 'url' && (
            <div className="space-y-3">
              <label htmlFor="web-url-input" className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
                Public Webpage or Article URL
              </label>
              <div className="relative">
                <Globe className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-blue-500" />
                <input
                  id="web-url-input"
                  type="url"
                  value={webUrl}
                  onChange={(e) => {
                    setWebUrl(e.target.value);
                    setLocalError(null);
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && !isLoading && handleGenerate()}
                  placeholder="https://example.com/blog/interesting-article"
                  disabled={isLoading}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 py-4 pr-10 pl-12 text-sm text-slate-900 placeholder-slate-400 transition-all focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10 sm:text-base dark:border-slate-700 dark:bg-slate-950/60 dark:text-white dark:focus:border-sky-400 dark:focus:bg-slate-950"
                />
                {webUrl && !isLoading && (
                  <button
                    type="button"
                    onClick={() => setWebUrl('')}
                    aria-label="Clear URL"
                    className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Automatically extracts the main readable article while filtering out ads, navigation bars, and popups.
              </p>
            </div>
          )}

          {activeTab === 'text' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="text-input" className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  Paste Articles, Paragraphs, or Notes
                </label>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {wordCount.toLocaleString()} {wordCount === 1 ? 'word' : 'words'} &middot; {textContent.length.toLocaleString()} / 120,000 chars
                </span>
              </div>
              <input
                type="text"
                value={textTitle}
                onChange={(e) => setTextTitle(e.target.value)}
                disabled={isLoading}
                placeholder="Optional title for your notes or article..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition-all focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950/60 dark:text-white dark:focus:border-sky-400"
              />
              <textarea
                id="text-input"
                rows={8}
                value={textContent}
                onChange={(e) => {
                  setTextContent(e.target.value);
                  setLocalError(null);
                }}
                disabled={isLoading}
                placeholder="Paste lengthy paragraphs, meeting transcripts, research notes, or articles here..."
                className="w-full resize-y rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-sm leading-relaxed text-slate-900 placeholder-slate-400 transition-all focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10 sm:text-base dark:border-slate-700 dark:bg-slate-950/60 dark:text-white dark:focus:border-sky-400 dark:focus:bg-slate-950"
              />
            </div>
          )}

          {activeTab === 'pdf' && (
            <div className="space-y-3">
              <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
                Upload a PDF Document
              </span>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!isLoading) setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => !isLoading && fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !isLoading) {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-all ${
                  isDragging
                    ? 'border-blue-500 bg-blue-50/80 dark:border-sky-400 dark:bg-sky-950/30'
                    : pdfFile
                      ? 'border-emerald-300 bg-emerald-50/50 dark:border-emerald-700 dark:bg-emerald-950/20'
                      : 'border-blue-200 bg-blue-50/30 hover:border-blue-400 hover:bg-blue-50/60 dark:border-slate-700 dark:bg-slate-950/40 dark:hover:border-sky-500/60 dark:hover:bg-slate-800/40'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  disabled={isLoading}
                  onChange={(e) => handleFileSelected(e.target.files?.[0] || null)}
                />
                {pdfFile ? (
                  <div className="flex flex-col items-center gap-2">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-400">
                      <FileText className="h-6 w-6" />
                    </div>
                    <p className="max-w-sm truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {pdfFile.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {(pdfFile.size / (1024 * 1024)).toFixed(2)} MB &middot; Ready to summarize
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPdfFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      className="mt-1 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 hover:border-red-200 hover:text-red-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    >
                      Remove file
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-sky-400">
                      <FileUp className="h-7 w-7" />
                    </div>
                    <p className="mt-4 text-sm font-semibold text-slate-800 dark:text-slate-100">
                      Drop your PDF here, or <span className="text-blue-600 underline dark:text-sky-400">browse files</span>
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Up to 20 MB &amp; 150 pages &middot; Extracts section-wise summaries &amp; definitions
                    </p>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Error Banner */}
          {displayedError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-sm text-red-800 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
              <div className="flex-1 leading-relaxed">{displayedError}</div>
              <button
                type="button"
                onClick={() => {
                  setLocalError(null);
                  onClearError();
                }}
                aria-label="Dismiss error"
                className="rounded-md p-0.5 text-red-500 hover:bg-red-100 dark:hover:bg-red-900/50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Auth Required Banner when signed out */}
          {!isAuthenticated && (
            <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-blue-200/80 bg-blue-50/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-blue-900/60 dark:bg-blue-950/35">
              <div className="flex items-start gap-2.5 text-sm text-blue-900 dark:text-sky-200">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-sky-400" />
                <span>
                  Please <strong className="font-semibold">sign up</strong> or{' '}
                  <strong className="font-semibold">log in</strong> to generate AI summaries.
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => onRequireAuth('login', 'Log in to your account to generate AI summaries.')}
                  className="rounded-xl border border-blue-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-300 dark:hover:bg-slate-800"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => onRequireAuth('register', 'Create a free account to start generating AI summaries.')}
                  className="rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700 dark:bg-sky-500 dark:hover:bg-sky-600"
                >
                  Sign Up
                </button>
              </div>
            </div>
          )}

          {/* Controls Row: Length Selector + Submit */}
          <div className="mt-6 flex flex-col gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                Length:
              </span>
              <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                {LENGTH_OPTIONS.map((opt) => {
                  const selected = summaryLength === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={isLoading}
                      onClick={() => onLengthChange(opt.id)}
                      title={opt.hint}
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all sm:text-sm ${
                        selected
                          ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/30 dark:bg-sky-500 dark:text-white'
                          : 'text-slate-600 hover:bg-white/70 hover:text-blue-700 dark:text-slate-300 dark:hover:bg-slate-700/60'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={isLoading}
              onClick={handleGenerate}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 via-blue-500 to-sky-500 px-8 py-3.5 text-sm font-bold text-white shadow-xl shadow-blue-500/35 ring-4 ring-blue-500/15 transition-all hover:-translate-y-0.5 hover:from-blue-700 hover:to-sky-600 hover:shadow-2xl hover:shadow-blue-500/40 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70 sm:text-base"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>Summarizing...</span>
                </>
              ) : !isAuthenticated ? (
                <>
                  <Lock className="h-4 w-4" />
                  <span>Login / Sign Up to Summarize</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-5 w-5" />
                  <span>Generate Summary</span>
                </>
              )}
            </button>
          </div>

          {/* Live Processing Progress Indicator */}
          {isLoading && (
            <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 dark:border-blue-900/50 dark:bg-blue-950/30">
              <div className="flex items-center justify-between text-xs font-semibold text-blue-800 dark:text-sky-300">
                <span>{stages[Math.min(progressStage, stages.length - 1)]}...</span>
                <span>Step {Math.min(progressStage + 1, stages.length)} of {stages.length}</span>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-blue-100 dark:bg-slate-800">
                <div
                  className="progress-shimmer h-full rounded-full transition-all duration-700"
                  style={{ width: `${Math.min(95, ((progressStage + 1) / stages.length) * 85 + 10)}%` }}
                />
              </div>
              <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                {stages.map((label, idx) => (
                  <div
                    key={label}
                    className={`flex items-center gap-1.5 text-xs ${
                      idx <= progressStage
                        ? 'font-medium text-blue-700 dark:text-sky-300'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        idx < progressStage
                          ? 'bg-emerald-500'
                          : idx === progressStage
                            ? 'animate-pulse bg-blue-600 dark:bg-sky-400'
                            : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    />
                    <span className="truncate">{label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
