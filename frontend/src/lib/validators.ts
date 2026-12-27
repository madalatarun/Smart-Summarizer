export function validateYouTubeUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) {
    return 'Please paste a YouTube video URL.';
  }
  const ytRegex =
    /^(https?:\/\/)?(www\.|m\.|music\.)?(youtube\.com\/(watch\?.*v=|shorts\/|embed\/|live\/)|youtu\.be\/)[A-Za-z0-9_-]{11}/i;
  if (!ytRegex.test(trimmed)) {
    return 'Please enter a valid YouTube URL (e.g., https://www.youtube.com/watch?v=...).';
  }
  return null;
}

export function validateWebUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) {
    return 'Please enter a website or article URL.';
  }
  try {
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(normalized);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return 'Only http:// and https:// URLs are supported.';
    }
    if (!parsed.hostname.includes('.')) {
      return 'Please enter a complete public domain name (e.g., https://example.com/article).';
    }
    return null;
  } catch {
    return 'Please enter a valid website URL.';
  }
}

export function validateTextContent(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) {
    return 'Please paste or type the text you want to summarize.';
  }
  if (trimmed.length < 30) {
    return 'Please enter at least 30 characters so we can generate a meaningful summary.';
  }
  if (trimmed.length > 120000) {
    return 'Text exceeds the 120,000-character limit. Please shorten it or upload a PDF.';
  }
  return null;
}

export function validatePdfFile(file: File | null): string | null {
  if (!file) {
    return 'Please choose a PDF file to summarize.';
  }
  if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
    return 'Only PDF documents (.pdf) are supported.';
  }
  const maxBytes = 20 * 1024 * 1024;
  if (file.size > maxBytes) {
    return 'PDF file size must be 20 MB or smaller.';
  }
  if (file.size === 0) {
    return 'The selected PDF file appears to be empty.';
  }
  return null;
}
