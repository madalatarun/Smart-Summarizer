import { Clock, FileText, Globe, History, Trash2, Type, X, Youtube } from 'lucide-react';
import type { SummaryResult } from '../types';

interface HistoryDrawerProps {
  open: boolean;
  items: SummaryResult[];
  onClose: () => void;
  onSelect: (item: SummaryResult) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

const ICONS = {
  youtube: Youtube,
  url: Globe,
  text: Type,
  pdf: FileText,
};

export function HistoryDrawer({
  open,
  items,
  onClose,
  onSelect,
  onDelete,
  onClearAll,
}: HistoryDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Summary History"
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-blue-600 dark:text-sky-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Summary History
            </h2>
            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-sky-300">
              {items.length}
            </span>
          </div>
          <div className="flex items-center gap-1">
            {items.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                Clear all
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close history"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-500 dark:bg-slate-800 dark:text-sky-400">
                <History className="h-7 w-7" />
              </div>
              <p className="mt-4 text-sm font-semibold text-slate-700 dark:text-slate-200">
                No summaries yet
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                Your summarized YouTube videos, articles, PDFs, and texts will automatically appear here.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map((item) => {
                const Icon = ICONS[item.source_type];
                const dateLabel = new Date(item.created_at).toLocaleString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                });
                return (
                  <li
                    key={item.id}
                    className="group rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 transition-all hover:border-blue-200 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-sky-500/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelect(item);
                          onClose();
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-600 uppercase dark:text-sky-400">
                          <Icon className="h-3.5 w-3.5" />
                          <span>{item.source_type}</span>
                          <span className="text-slate-300 dark:text-slate-600">&bull;</span>
                          <span className="capitalize text-slate-500 dark:text-slate-400">{item.summary_length}</span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-sm font-semibold text-slate-900 dark:text-white">
                          {item.title || 'Untitled Summary'}
                        </p>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                          {item.summary}
                        </p>
                        <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-400">
                          <Clock className="h-3 w-3" />
                          <span>{dateLabel}</span>
                          <span>&middot;</span>
                          <span>{item.reading_time_minutes} min read</span>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(item.id)}
                        aria-label="Delete summary"
                        className="rounded-lg p-1.5 text-slate-400 opacity-70 transition-colors hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
