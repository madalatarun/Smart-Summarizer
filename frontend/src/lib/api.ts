import type {
  AuthResponse,
  HealthStatus,
  SummaryLength,
  SummaryResult,
  User,
} from '../types';
import { getAuthToken, getClientId } from './storage';

const DEFAULT_DEV_API_BASE = 'http://localhost:8000';
const DEFAULT_PROD_API_BASE = 'https://smart-summarizer-tuvl.onrender.com';

function normalizeApiBase(raw: string | undefined): string {
  const cleaned = (raw || '').trim().replace(/\/+$/, '');
  return cleaned.replace(/\/api$/i, '');
}

function resolveApiBase(): string {
  const configured = normalizeApiBase(import.meta.env.VITE_API_BASE_URL);
  if (configured) return configured;

  if (import.meta.env.DEV) return DEFAULT_DEV_API_BASE;

  // Call Render directly in production so long YouTube videos & large PDFs
  // do not hit Vercel's proxy timeout (Render CORS allows *.vercel.app origins).
  return DEFAULT_PROD_API_BASE;
}

const API_BASE = resolveApiBase();

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function buildHeaders(includeJson = true): HeadersInit {
  const headers: Record<string, string> = {
    'X-Client-Id': getClientId(),
  };
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  const token = getAuthToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function parseError(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data?.detail === 'string') return data.detail;
    if (typeof data?.message === 'string') return data.message;
  } catch {
    // non-json response
  }
  if (response.status === 504) {
    return 'The request timed out while processing long content. Please try Short length or retry in a moment.';
  }
  if (response.status === 502 || response.status === 503) {
    return 'The backend is temporarily busy or waking up. Please wait a few seconds and try again.';
  }
  if (response.status === 0 || response.status >= 500) {
    return 'The server encountered an unexpected error. Please try again in a moment.';
  }
  return `Request failed with status ${response.status}.`;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = `${API_BASE}${path}`;
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new ApiError(
      import.meta.env.DEV
        ? 'Unable to reach the SmartSummarizer backend. Make sure the API server is running on port 8000.'
        : 'Unable to reach the SmartSummarizer backend server. It may be waking up or blocked by CORS—please wait a few seconds and try again.',
      0
    );
  }
  if (!response.ok) {
    throw new ApiError(await parseError(response), response.status);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export function fetchHealth(): Promise<HealthStatus> {
  return request<HealthStatus>('/api/health');
}

export function summarizeYouTube(url: string, length: SummaryLength): Promise<SummaryResult> {
  return request<SummaryResult>('/api/summarize/youtube', {
    method: 'POST',
    headers: buildHeaders(true),
    body: JSON.stringify({ url, length }),
  });
}

export function summarizeUrl(url: string, length: SummaryLength): Promise<SummaryResult> {
  return request<SummaryResult>('/api/summarize/url', {
    method: 'POST',
    headers: buildHeaders(true),
    body: JSON.stringify({ url, length }),
  });
}

export function summarizeText(
  text: string,
  length: SummaryLength,
  title?: string
): Promise<SummaryResult> {
  return request<SummaryResult>('/api/summarize/text', {
    method: 'POST',
    headers: buildHeaders(true),
    body: JSON.stringify({ text, length, title: title?.trim() || undefined }),
  });
}

export function summarizePdf(file: File, length: SummaryLength): Promise<SummaryResult> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('length', length);
  return request<SummaryResult>('/api/summarize/pdf', {
    method: 'POST',
    headers: buildHeaders(false),
    body: formData,
  });
}

export async function exportSummaryFile(
  result: SummaryResult,
  format: 'txt' | 'pdf'
): Promise<void> {
  const response = await fetch(`${API_BASE}/api/summarize/export/${format}`, {
    method: 'POST',
    headers: buildHeaders(true),
    body: JSON.stringify({
      title: result.title || 'SmartSummarizer Summary',
      source_type: result.source_type,
      source_label: result.source_label || null,
      summary_length: result.summary_length,
      summary: result.summary,
      important_points: result.important_points,
      key_takeaways: result.key_takeaways,
      keywords: result.keywords,
      timestamps: result.timestamps,
      sections: result.sections,
      definitions: result.definitions,
      reading_time_minutes: result.reading_time_minutes,
    }),
  });

  if (!response.ok) {
    throw new ApiError(await parseError(response), response.status);
  }

  const blob = await response.blob();
  const safeBase = (result.title || 'smartsummarizer-summary')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  const filename = `${safeBase || 'smartsummarizer-summary'}.${format}`;

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}

export function fetchHistory(): Promise<{ items: SummaryResult[]; total: number }> {
  return request<{ items: SummaryResult[]; total: number }>('/api/history', {
    headers: buildHeaders(false),
  });
}

export function deleteHistoryItem(id: string): Promise<void> {
  return request<void>(`/api/history/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: buildHeaders(false),
  });
}

export function clearHistoryApi(): Promise<void> {
  return request<void>('/api/history', {
    method: 'DELETE',
    headers: buildHeaders(false),
  });
}

export function registerUser(name: string, email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
}

export function loginUser(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
}

export function fetchCurrentUser(): Promise<User> {
  return request<User>('/api/auth/me', {
    headers: buildHeaders(false),
  });
}

export function requestPasswordReset(email: string): Promise<{ message: string }> {
  return request<{ message: string }>('/api/auth/forgot-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
}

export function resetPassword(payload: {
  email?: string;
  token?: string;
  code?: string;
  new_password: string;
}): Promise<{ message: string }> {
  return request<{ message: string }>('/api/auth/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}
