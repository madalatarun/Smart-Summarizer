import type { SummaryResult } from '../types';

const TOKEN_KEY = 'smartsummarizer_token';
const THEME_KEY = 'smartsummarizer_theme';
const HISTORY_KEY = 'smartsummarizer_history';
const CLIENT_ID_KEY = 'smartsummarizer_client_id';
const HAS_ACCOUNT_KEY = 'smartsummarizer_has_account';
const LAST_EMAIL_KEY = 'smartsummarizer_last_email';

export function hasSignedUpBefore(): boolean {
  try {
    return localStorage.getItem(HAS_ACCOUNT_KEY) === '1';
  } catch {
    return false;
  }
}

export function getRememberedEmail(): string {
  try {
    return localStorage.getItem(LAST_EMAIL_KEY) || '';
  } catch {
    return '';
  }
}

export function markHasSignedUp(email?: string): void {
  try {
    localStorage.setItem(HAS_ACCOUNT_KEY, '1');
    if (email && email.trim()) {
      localStorage.setItem(LAST_EMAIL_KEY, email.trim().toLowerCase());
    }
  } catch {
    // ignore storage errors
  }
}

export function getAuthToken(): string | null {
  try {
    // Clear any legacy persistent token so closing the tab/browser requires logging in again.
    localStorage.removeItem(TOKEN_KEY);
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
    if (token) {
      sessionStorage.setItem(TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function getStoredTheme(): 'light' | 'dark' | null {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'dark' || value === 'light' ? value : null;
  } catch {
    return null;
  }
}

export function setStoredTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function getClientId(): string {
  try {
    let existing = localStorage.getItem(CLIENT_ID_KEY);
    if (!existing) {
      existing =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `guest-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(CLIENT_ID_KEY, existing);
    }
    return existing;
  } catch {
    return 'guest-session';
  }
}

export function loadLocalHistory(): SummaryResult[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalHistory(items: SummaryResult[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 40)));
  } catch {
    // ignore quota errors
  }
}
