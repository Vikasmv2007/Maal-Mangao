export interface RecordedAudio {
  audioBase64: string;
  audioMimeType: string;
  durationMs: number;
}

export interface AudioMeterFrame {
  levels: number[];
  volume: number;
}

export interface StartRecordingOptions {
  onAudioFrame?: (frame: AudioMeterFrame) => void;
  bandCount?: number;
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

function stopStreamTracks(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // Ignore track stop errors
    }
  }
}

export class MicrophoneRecorder {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private startedAt = 0;
  private chosenMimeType = '';

  private audioCtx: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private rafId: number | null = null;
  private frameCallback: ((frame: AudioMeterFrame) => void) | null = null;
  private smoothedVolume = 0;
  private sessionToken = 0;

  async start(options?: StartRecordingOptions): Promise<void> {
    if (!isAudioRecordingSupported()) {
      throw new Error('Microphone recording is not supported in this browser.');
    }

    this.cleanup();
    const session = ++this.sessionToken;

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    if (session !== this.sessionToken) {
      stopStreamTracks(stream);
      throw new Error('Microphone recording was cancelled.');
    }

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

    this.setupAudioMeter(stream, options);
  }

  async stop(): Promise<RecordedAudio> {
    const recorder = this.recorder;
    if (!recorder) {
      this.cleanup();
      throw new Error('No active microphone recording.');
    }

    this.stopAudioMeter();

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
    this.sessionToken++;
    try {
      if (this.recorder && this.recorder.state !== 'inactive') {
        this.recorder.stop();
      }
    } catch {
      // Ignore abort stop error
    }
    this.cleanup();
  }

  private setupAudioMeter(stream: MediaStream, options?: StartRecordingOptions): void {
    const onAudioFrame = options?.onAudioFrame;
    const bandCount = Math.max(1, Math.min(32, Math.round(options?.bandCount ?? 16)));

    try {
      const AudioCtx =
        typeof window !== 'undefined'
          ? window.AudioContext ||
            (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
          : undefined;
      if (!AudioCtx) {
        return;
      }

      const audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
        void audioCtx.resume().catch(() => {});
      }

      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.72;

      source.connect(analyser);

      this.audioCtx = audioCtx;
      this.sourceNode = source;
      this.analyserNode = analyser;
      this.smoothedVolume = 0;

      if (!onAudioFrame || typeof requestAnimationFrame !== 'function') {
        return;
      }

      this.frameCallback = onAudioFrame;
      const freqData = new Uint8Array(analyser.frequencyBinCount);
      const timeData = new Uint8Array(analyser.fftSize);
      const usableBins = Math.min(freqData.length, Math.max(bandCount, 20));
      let lastEmitAt = 0;

      const tick = (now: number) => {
        if (!this.analyserNode || !this.frameCallback) {
          return;
        }

        if (lastEmitAt === 0 || now - lastEmitAt >= 15) {
          lastEmitAt = now;

          this.analyserNode.getByteFrequencyData(freqData);
          this.analyserNode.getByteTimeDomainData(timeData);

          const levels: number[] = new Array(bandCount);
          for (let i = 0; i < bandCount; i++) {
            const start = Math.floor((i * usableBins) / bandCount);
            const end = Math.max(start + 1, Math.floor(((i + 1) * usableBins) / bandCount));
            let sum = 0;
            let peak = 0;
            for (let b = start; b < end; b++) {
              const val = freqData[b] ?? 0;
              sum += val;
              if (val > peak) peak = val;
            }
            const avg = sum / (end - start);
            const blended = (avg * 0.55 + peak * 0.45) / 255;
            levels[i] = Math.min(1, Math.max(0, Number(blended.toFixed(4))));
          }

          let sumSquares = 0;
          for (let i = 0; i < timeData.length; i++) {
            const centered = ((timeData[i] ?? 128) - 128) / 128;
            sumSquares += centered * centered;
          }
          const rms = Math.sqrt(sumSquares / Math.max(1, timeData.length));
          const normalizedRms = Math.min(1, Math.max(0, rms * 3.0));
          this.smoothedVolume = this.smoothedVolume * 0.65 + normalizedRms * 0.35;

          this.frameCallback({
            levels,
            volume: Math.min(1, Math.max(0, Number(this.smoothedVolume.toFixed(4)))),
          });
        }

        this.rafId = requestAnimationFrame(tick);
      };

      this.rafId = requestAnimationFrame(tick);
    } catch {
      this.stopAudioMeter();
    }
  }

  private stopAudioMeter(): void {
    this.frameCallback = null;
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId);
    }
    this.rafId = null;

    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.sourceNode = null;
    }

    if (this.analyserNode) {
      try {
        this.analyserNode.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this.analyserNode = null;
    }

    if (this.audioCtx) {
      try {
        if (this.audioCtx.state !== 'closed') {
          void this.audioCtx.close().catch(() => {});
        }
      } catch {
        // Ignore AudioContext close errors
      }
      this.audioCtx = null;
    }

    this.smoothedVolume = 0;
  }

  private cleanup(): void {
    this.stopAudioMeter();
    stopStreamTracks(this.stream);
    this.stream = null;
    this.recorder = null;
    this.chunks = [];
  }
}
