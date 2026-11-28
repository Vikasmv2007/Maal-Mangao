export type StockReason = 'out_of_stock' | 'customer_asked' | 'running_low';

export type LanguageCode = 'auto' | 'hi-IN' | 'kn-IN' | 'en-IN' | 'mr-IN' | 'ta-IN';

export interface StockItem {
  id: string;
  name: string;
  quantity?: number;
  unit?: string;
  reason: StockReason;
  asked_count: number;
  updatedAt: string;
}

export interface StockList {
  id: string;
  name: string;
  items: StockItem[];
  createdAt: string;
}

export interface ClarificationRequest {
  question: string;
  options: string[];
}

export interface ShopSettings {
  ownerPhone: string;
  supplierName: string;
  supplierPhone: string;
  defaultLanguage: LanguageCode;
}

export interface FuzzyMatchHint {
  canonicalName: string;
  matchedAlias: string;
  token: string;
  score: number;
}

export interface AgentRequest {
  transcript?: string;
  audioBase64?: string;
  audioMimeType?: string;
  items: StockItem[];
  language: LanguageCode;
  settings: ShopSettings;
  summaryShown: boolean;
  pendingClarification?: ClarificationRequest | null;
  pendingClearConfirmation?: boolean;
}

export interface AgentResponse {
  list: StockItem[];
  reply_text: string;
  language: string;
  heard_transcript?: string;
  clarification?: ClarificationRequest;
  whatsapp_url?: string;
  whatsapp_message?: string;
  summary_shown?: boolean;
  pending_clear_confirmation?: boolean;
  cleared?: boolean;
  fuzzy_hints?: FuzzyMatchHint[];
  error?: string;
}

export interface DayHistoryEntry {
  date: string;
  listName?: string;
  items: StockItem[];
  sentAt?: string;
}
