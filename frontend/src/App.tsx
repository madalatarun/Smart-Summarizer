import { useCallback, useEffect, useRef, useState } from 'react';
import { AboutSection } from './components/AboutSection';
import { AuthModal } from './components/AuthModal';
import { FeaturesSection } from './components/FeaturesSection';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { HistoryDrawer } from './components/HistoryDrawer';
import { SummarizerCard } from './components/SummarizerCard';
import { SummaryDashboard } from './components/SummaryDashboard';
import { ToastContainer } from './components/Toast';
import { useAuth } from './context/AuthContext';
import {
  clearHistoryApi,
  deleteHistoryItem,
  exportSummaryFile,
  fetchHealth,
  fetchHistory,
  summarizePdf,
  summarizeText,
  summarizeUrl,
  summarizeYouTube,
} from './lib/api';
import { loadLocalHistory, saveLocalHistory } from './lib/storage';
import type {
  HealthStatus,
  LastInputPayload,
  SourceType,
  SummaryLength,
  SummaryResult,
  ToastMessage,
} from './types';

function formatSummaryForClipboard(result: SummaryResult): string {
  const lines: string[] = [
    result.title || 'SmartSummarizer Summary',
    `Source: ${result.source_type.toUpperCase()} | Length: ${result.summary_length} | ${result.reading_time_minutes} min read`,
    '',
    'SUMMARY',
    result.summary,
  ];
  if (result.important_points.length > 0) {
    lines.push('', 'IMPORTANT POINTS', ...result.important_points.map((p) => `- ${p}`));
  }
  if (result.key_takeaways.length > 0) {
    lines.push('', 'KEY TAKEAWAYS', ...result.key_takeaways.map((t) => `* ${t}`));
  }
  if (result.timestamps.length > 0) {
    lines.push('', 'TIMESTAMPS', ...result.timestamps.map((ts) => `[${ts.time}] ${ts.topic}`));
  }
  if (result.sections.length > 0) {
    lines.push('', 'SECTIONS');
    result.sections.forEach((sec) => {
      lines.push(`\n## ${sec.heading}\n${sec.summary}`);
      sec.key_points.forEach((kp) => lines.push(`  - ${kp}`));
    });
  }
  if (result.definitions.length > 0) {
    lines.push('', 'DEFINITIONS', ...result.definitions.map((d) => `- ${d.term}: ${d.definition}`));
  }
  if (result.keywords.length > 0) {
    lines.push('', `KEYWORDS: ${result.keywords.join(', ')}`);
  }
  return lines.join('\n');
}

export default function App() {
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<SourceType>('youtube');
  const [summaryLength, setSummaryLength] = useState<SummaryLength>('medium');
  const [result, setResult] = useState<SummaryResult | null>(null);
  const [lastPayload, setLastPayload] = useState<LastInputPayload | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [progressStage, setProgressStage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);

  const [history, setHistory] = useState<SummaryResult[]>(() => loadLocalHistory());
  const [historyOpen, setHistoryOpen] = useState(false);

  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const stageTimerRef = useRef<number | null>(null);

  const pushToast = useCallback((type: ToastMessage['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Load backend health status
  useEffect(() => {
    fetchHealth()
      .then((h) => setHealth(h))
      .catch(() => setHealth(null));
  }, []);

  // Sync history from SQLite backend (falls back gracefully to localStorage if offline)
  const refreshHistory = useCallback(async () => {
    try {
      const data = await fetchHistory();
      setHistory(data.items);
      saveLocalHistory(data.items);
    } catch {
      setHistory(loadLocalHistory());
    }
  }, []);

  useEffect(() => {
    refreshHistory();
  }, [user, refreshHistory]);

  const stopStageTimer = () => {
    if (stageTimerRef.current !== null) {
      window.clearInterval(stageTimerRef.current);
      stageTimerRef.current = null;
    }
  };

  useEffect(() => () => stopStageTimer(), []);

  const runSummarization = useCallback(
    async (payload: LastInputPayload, lengthToUse: SummaryLength) => {
      setError(null);
      setIsLoading(true);
      setProgressStage(0);
      setLastPayload(payload);

      stopStageTimer();
      stageTimerRef.current = window.setInterval(() => {
        setProgressStage((prev) => (prev < 2 ? prev + 1 : prev));
      }, 1700);

      try {
        let res: SummaryResult;
        if (payload.sourceType === 'youtube') {
          res = await summarizeYouTube(payload.youtubeUrl || '', lengthToUse);
        } else if (payload.sourceType === 'url') {
          res = await summarizeUrl(payload.webUrl || '', lengthToUse);
        } else if (payload.sourceType === 'text') {
          res = await summarizeText(payload.text || '', lengthToUse, payload.textTitle);
        } else {
          if (!payload.pdfFile) throw new Error('Please choose a PDF file to summarize.');
          res = await summarizePdf(payload.pdfFile, lengthToUse);
        }

        setResult(res);
        setSummaryLength(res.summary_length);
        setHistory((prev) => {
          const updated = [res, ...prev.filter((item) => item.id !== res.id)].slice(0, 40);
          saveLocalHistory(updated);
          return updated;
        });
        pushToast('success', 'Summary generated successfully!');

        window.setTimeout(() => {
          document.getElementById('results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 120);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Something went wrong while summarizing.';
        setError(message);
        pushToast('error', message);
      } finally {
        stopStageTimer();
        setIsLoading(false);
        setProgressStage(0);
      }
    },
    [pushToast]
  );

  const handleSubmit = (payload: LastInputPayload) => {
    runSummarization(payload, summaryLength);
  };

  const handleRegenerate = (nextLength?: SummaryLength) => {
    const lengthToUse = nextLength || summaryLength;
    if (!lastPayload) {
      pushToast('info', 'Re-enter your source content above to generate a fresh summary.');
      document.getElementById('home')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    setSummaryLength(lengthToUse);
    runSummarization(lastPayload, lengthToUse);
  };

  const handleCopy = async () => {
    if (!result) return;
    const text = formatSummaryForClipboard(result);
    try {
      await navigator.clipboard.writeText(text);
      pushToast('success', 'Summary copied to clipboard.');
    } catch {
      pushToast('error', 'Could not copy automatically. Please select and copy manually.');
    }
  };

  const handleDownload = async (format: 'txt' | 'pdf') => {
    if (!result) return;
    try {
      await exportSummaryFile(result, format);
      pushToast('success', `Downloaded summary as ${format.toUpperCase()}.`);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : `Failed to export ${format.toUpperCase()}.`);
    }
  };

  const handleDeleteHistory = async (id: string) => {
    try {
      await deleteHistoryItem(id);
    } catch {
      // still remove from local cache
    }
    setHistory((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      saveLocalHistory(updated);
      return updated;
    });
    if (result?.id === id) setResult(null);
    pushToast('info', 'Summary removed from history.');
  };

  const handleClearAllHistory = async () => {
    try {
      await clearHistoryApi();
    } catch {
      // still clear local cache
    }
    setHistory([]);
    saveLocalHistory([]);
    pushToast('info', 'Summary history cleared.');
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header
        historyCount={history.length}
        onOpenHistory={() => setHistoryOpen(true)}
        onOpenAuth={(mode) => {
          setAuthMode(mode);
          setAuthOpen(true);
        }}
      />

      <main className="flex-1">
        <HeroSection health={health} />

        <SummarizerCard
          activeTab={activeTab}
          onTabChange={setActiveTab}
          summaryLength={summaryLength}
          onLengthChange={setSummaryLength}
          isLoading={isLoading}
          progressStage={progressStage}
          error={error}
          onClearError={() => setError(null)}
          onSubmit={handleSubmit}
        />

        {result && (
          <SummaryDashboard
            result={result}
            isRegenerating={isLoading}
            onCopy={handleCopy}
            onDownloadTxt={() => handleDownload('txt')}
            onDownloadPdf={() => handleDownload('pdf')}
            onRegenerate={handleRegenerate}
            onClear={() => {
              setResult(null);
              setError(null);
              pushToast('info', 'Summary cleared.');
            }}
          />
        )}

        <FeaturesSection onTryFeature={(tab) => setActiveTab(tab)} />
        <AboutSection />
      </main>

      <Footer />

      <HistoryDrawer
        open={historyOpen}
        items={history}
        onClose={() => setHistoryOpen(false)}
        onSelect={(item) => {
          setResult(item);
          setSummaryLength(item.summary_length);
          window.setTimeout(() => {
            document.getElementById('results')?.scrollIntoView({ behavior: 'smooth' });
          }, 80);
        }}
        onDelete={handleDeleteHistory}
        onClearAll={handleClearAllHistory}
      />

      <AuthModal
        open={authOpen}
        mode={authMode}
        onModeChange={setAuthMode}
        onClose={() => setAuthOpen(false)}
        onSuccess={(msg) => pushToast('success', msg)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
