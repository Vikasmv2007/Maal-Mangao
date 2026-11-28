import type { LanguageCode } from '../shared/types.ts';

export interface SpeechCallbacks {
  onInterimResult: (transcript: string) => void;
  onFinalResult: (transcript: string) => void;
  onError: (errorCode: string, message: string) => void;
  onEnd: () => void;
}

export interface SpeechRecognitionProvider {
  readonly id: string;
  isSupported(): boolean;
  start(language: LanguageCode, callbacks: SpeechCallbacks): void;
  stop(): void;
  abort(): void;
}

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error: string; message?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

function getSpeechConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export class WebSpeechProvider implements SpeechRecognitionProvider {
  readonly id = 'web-speech';
  private recognition: BrowserSpeechRecognition | null = null;
  private isStopping = false;
  private accumulatedFinal = '';
  private latestInterim = '';
  private callbacks: SpeechCallbacks | null = null;

  isSupported(): boolean {
    return getSpeechConstructor() !== null;
  }

  start(language: LanguageCode, callbacks: SpeechCallbacks): void {
    const Ctor = getSpeechConstructor();
    if (!Ctor) {
      callbacks.onError('not-supported', 'Voice recognition is not supported in this browser.');
      return;
    }

    this.abort();
    this.isStopping = false;
    this.accumulatedFinal = '';
    this.latestInterim = '';
    this.callbacks = callbacks;

    const rec = new Ctor();
    rec.lang = language === 'auto' ? 'hi-IN' : language;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onresult = (event: BrowserSpeechRecognitionEvent) => {
      let finalChunk = '';
      let interimChunk = '';
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalChunk += (finalChunk ? ' ' : '') + text.trim();
        } else {
          interimChunk += (interimChunk ? ' ' : '') + text.trim();
        }
      }
      this.accumulatedFinal = finalChunk;
      this.latestInterim = interimChunk;
      const combined = [finalChunk, interimChunk].filter(Boolean).join(' ').trim();
      this.callbacks?.onInterimResult(combined);
    };

    rec.onerror = (event) => {
      if (event.error === 'aborted' && this.isStopping) return;
      this.callbacks?.onError(event.error || 'unknown', event.message || 'Microphone error');
    };

    rec.onend = () => {
      const full = [this.accumulatedFinal, this.latestInterim].filter(Boolean).join(' ').trim();
      const cb = this.callbacks;
      this.recognition = null;
      this.callbacks = null;
      if (cb) {
        if (full) {
          cb.onFinalResult(full);
        }
        cb.onEnd();
      }
    };

    this.recognition = rec;
    try {
      rec.start();
    } catch (err) {
      callbacks.onError('start-failed', err instanceof Error ? err.message : 'Could not start mic');
    }
  }

  stop(): void {
    this.isStopping = true;
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        this.callbacks?.onEnd();
      }
    }
  }

  abort(): void {
    this.isStopping = true;
    if (this.recognition) {
      const rec = this.recognition;
      this.recognition = null;
      this.callbacks = null;
      try {
        rec.abort();
      } catch {
        // Ignore abort errors
      }
    }
  }
}
