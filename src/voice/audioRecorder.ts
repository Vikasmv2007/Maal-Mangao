export interface RecordedAudio {
  audioBase64: string;
  audioMimeType: string;
  durationMs: number;
}

export function isAudioRecordingSupported(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  return Boolean(
    navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      typeof MediaRecorder !== 'undefined'
  );
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function normalizeMimeType(rawMime: string): string {
  const base = (rawMime || 'audio/webm').split(';')[0].trim().toLowerCase();
  if (!base.startsWith('audio/')) return 'audio/webm';
  return base;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Could not encode audio recording.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Could not read audio recording.'));
    reader.readAsDataURL(blob);
  });
}

export class MicrophoneRecorder {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private startedAt = 0;
  private chosenMimeType = '';

  async start(): Promise<void> {
    if (!isAudioRecordingSupported()) {
      throw new Error('Microphone recording is not supported in this browser.');
    }

    this.cleanup();

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    this.stream = stream;

    const mimeType = pickSupportedMimeType();
    this.chosenMimeType = mimeType;
    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType })
      : new MediaRecorder(stream);

    this.chunks = [];
    this.startedAt = Date.now();
    recorder.ondataavailable = (ev: BlobEvent) => {
      if (ev.data && ev.data.size > 0) {
        this.chunks.push(ev.data);
      }
    };

    this.recorder = recorder;
    recorder.start(200);
  }

  async stop(): Promise<RecordedAudio> {
    const recorder = this.recorder;
    if (!recorder) {
      this.cleanup();
      throw new Error('No active microphone recording.');
    }

    const durationMs = Math.max(0, Date.now() - this.startedAt);
    const mimeType = normalizeMimeType(recorder.mimeType || this.chosenMimeType || 'audio/webm');

    const blob = await new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => {
        const merged = new Blob(this.chunks, { type: mimeType });
        resolve(merged);
      };
      recorder.onerror = () => {
        reject(new Error('Microphone recording failed.'));
      };
      try {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        } else {
          resolve(new Blob(this.chunks, { type: mimeType }));
        }
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Failed to stop microphone.'));
      }
    });

    this.cleanup();

    if (blob.size < 250) {
      throw new Error('No clear voice captured. Please speak clearly into the mic.');
    }

    const audioBase64 = await blobToBase64(blob);
    return {
      audioBase64,
      audioMimeType: mimeType,
      durationMs,
    };
  }

  abort(): void {
    try {
      if (this.recorder && this.recorder.state !== 'inactive') {
        this.recorder.stop();
      }
    } catch {
      // Ignore abort stop error
    }
    this.cleanup();
  }

  private cleanup(): void {
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      }
    }
    this.stream = null;
    this.recorder = null;
    this.chunks = [];
  }
}
