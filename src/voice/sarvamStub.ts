import type { LanguageCode } from '../shared/types.ts';
import type { SpeechCallbacks, SpeechRecognitionProvider } from './speechProvider.ts';

/**
 * Sarvam AI Saarika STT Provider Stub.
 *
 * Swap this into App.tsx in place of WebSpeechProvider when integrating Sarvam AI
 * for noisy Indian kirana counter environments and mixed Kannada/Hindi speech.
 *
 * Recommended server proxy flow:
 * 1. Capture 16kHz PCM/WebM audio via MediaRecorder while the mic button is held.
 * 2. POST audio blob + language_code ("kn-IN" | "hi-IN" | "en-IN" | "mr-IN" | "ta-IN" | "unknown")
 *    to a server route (/api/stt/sarvam) that forwards to Sarvam's /speech-to-text endpoint
 *    using process.env.SARVAM_API_KEY (api-subscription-key header).
 * 3. Emit onFinalResult(transcript) with the returned text.
 */
export class SarvamSpeechProvider implements SpeechRecognitionProvider {
  readonly id = 'sarvam-ai-stub';

  isSupported(): boolean {
    return typeof window !== 'undefined' && typeof navigator?.mediaDevices?.getUserMedia === 'function';
  }

  start(_language: LanguageCode, callbacks: SpeechCallbacks): void {
    callbacks.onError(
      'sarvam-stub',
      'Sarvam AI provider is a stub. Configure SARVAM_API_KEY and /api/stt/sarvam to enable.'
    );
  }

  stop(): void {
    // Stop MediaRecorder and upload recorded chunks to /api/stt/sarvam
  }

  abort(): void {
    // Discard MediaRecorder stream
  }
}
