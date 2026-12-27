export type SourceType = 'youtube' | 'url' | 'text' | 'pdf';

export type SummaryLength = 'short' | 'medium' | 'detailed';

export interface TimestampItem {
  time: string;
  seconds: number;
  topic: string;
}

export interface SectionSummaryItem {
  heading: string;
  summary: string;
  key_points: string[];
}

export interface DefinitionItem {
  term: string;
  definition: string;
}

export interface SummaryResult {
  id: string;
  source_type: SourceType;
  source_label?: string | null;
  title?: string | null;
  summary_length: SummaryLength;
  summary: string;
  important_points: string[];
  key_takeaways: string[];
  keywords: string[];
  timestamps: TimestampItem[];
  sections: SectionSummaryItem[];
  definitions: DefinitionItem[];
  original_word_count: number;
  summary_word_count: number;
  reading_time_minutes: number;
  original_reading_time_minutes: number;
  time_saved_percent: number;
  model_used?: string | null;
  created_at: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface HealthStatus {
  status: string;
  version: string;
  gemini_configured: boolean;
  gemini_model: string;
  database_dialect: string;
}

export interface LastInputPayload {
  sourceType: SourceType;
  youtubeUrl?: string;
  webUrl?: string;
  text?: string;
  textTitle?: string;
  pdfFile?: File | null;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}
