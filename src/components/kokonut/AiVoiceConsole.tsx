import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Mic, Square, X } from 'lucide-react';
import { AiTextLoading } from './AiTextLoading.tsx';
import { ReactiveVoiceBar } from './ReactiveVoiceBar.tsx';

export type VoiceConsoleStatus = 'idle' | 'recording' | 'processing';

export interface AiVoiceConsoleProps {
  status: VoiceConsoleStatus;
  tapLocked?: boolean;
  micSupported?: boolean;
  disabled?: boolean;
  statusPrompt?: string;
  processingPhrases?: string[];
  idleLabel?: string;
  recordingLabel?: string;
  processingLabel?: string;
  cancelLabel?: string;
  helperText?: React.ReactNode;
  headerSlot?: React.ReactNode;
  samplesSlot?: React.ReactNode;
  inlineFlowSlot?: React.ReactNode;
  footerSlot?: React.ReactNode;
  waveformBars?: number;
  audioLevels?: number[];
  audioVolume?: number;
  ariaLabel?: string;
  onMicPointerDown: () => void;
  onMicPointerUp: () => void;
  onMicPointerCancel?: () => void;
  onCancel?: () => void;
  className?: string;
}

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const AiVoiceConsole: React.FC<AiVoiceConsoleProps> = ({
  status,
  tapLocked = false,
  micSupported = true,
  disabled = false,
  statusPrompt,
  processingPhrases = [
    'Gemini samajh raha hai...',
    'Matching kirana items...',
    'Updating stock list...',
  ],
  idleLabel = 'Speak Now',
  recordingLabel = 'Tap to Send',
  processingLabel = 'Working...',
  cancelLabel = 'Cancel recording',
  helperText,
  headerSlot,
  samplesSlot,
  inlineFlowSlot,
  footerSlot,
  waveformBars = 22,
  audioLevels,
  audioVolume,
  ariaLabel,
  onMicPointerDown,
  onMicPointerUp,
  onMicPointerCancel,
  onCancel,
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (status !== 'recording') {
      setElapsedSeconds(0);
      return;
    }

    const startedAt = Date.now();
    setElapsedSeconds(0);
    const interval = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 250);

    return () => window.clearInterval(interval);
  }, [status]);

  const isRecording = status === 'recording';
  const isProcessing = status === 'processing';
  const isButtonDisabled = disabled || isProcessing;

  const clampedAudioVolume = Math.min(
    1,
    Math.max(0, typeof audioVolume === 'number' && Number.isFinite(audioVolume) ? audioVolume : 0)
  );
  const recordingRingScale = 1.03 + clampedAudioVolume * 0.14;
  const recordingRingGlow =
    isRecording && !prefersReducedMotion
      ? `0 0 ${Math.round(14 + clampedAudioVolume * 26)}px rgba(217, 72, 15, ${(
          0.16 +
          clampedAudioVolume * 0.28
        ).toFixed(2)})`
      : undefined;

  const resolvedPrompt =
    statusPrompt ??
    (isRecording
      ? tapLocked
        ? 'Listening... Tap mic again to add item'
        : 'Sun rahe hain... Release or tap to send'
      : isProcessing
        ? processingPhrases[0]
        : 'Tap or Hold & Speak any item');

  const resolvedAriaLabel =
    ariaLabel ?? (isRecording ? 'Stop and send voice' : 'Tap or hold and speak');

  return (
    <div className={`card-soft p-6 text-center ${className}`.trim()}>
      {headerSlot}

      {/* Kokonut Status Island Pill — wraps cleanly without mid-word clipping */}
      <div className="flex justify-center">
        <motion.div
          layout={!prefersReducedMotion}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { type: 'spring', stiffness: 420, damping: 32 }
          }
          className={`inline-flex max-w-full min-w-0 flex-wrap items-center justify-center gap-2 rounded-[20px] px-4 py-2 text-sm font-semibold transition-colors ${
            isRecording
              ? 'border border-[#D9480F]/30 bg-[#FFF8EF] text-[#1F2933]'
              : isProcessing
                ? 'border border-[#1F2933]/15 bg-[#FFF8EF] text-[#1F2933]'
                : 'border border-[#1F2933]/8 bg-[#FFF8EF] text-[#6B7280]'
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              isRecording
                ? 'bg-[#B83B0A]'
                : isProcessing
                  ? 'bg-[#1F2933]'
                  : 'bg-[#D9480F]'
            }`}
          />

          {isProcessing ? (
            <AiTextLoading
              texts={processingPhrases}
              className="min-w-0"
              textClassName="text-sm leading-snug"
            />
          ) : (
            <span className="min-w-0 break-words text-center leading-snug">
              {resolvedPrompt}
            </span>
          )}

          {isRecording && (
            <span
              aria-live="off"
              className="shrink-0 rounded-full bg-[#D9480F]/10 px-2 py-0.5 text-xs font-bold text-[#D9480F] tabular-nums"
            >
              {formatElapsed(elapsedSeconds)}
            </span>
          )}
        </motion.div>
      </div>

      {/* Central 3-Layer Voice Button */}
      <div className="mt-5 flex justify-center">
        <div className="relative flex items-center justify-center">
          {/* Animated pulsing outer ring when recording */}
          {isRecording && !prefersReducedMotion && (
            <motion.span
              aria-hidden="true"
              initial={{ scale: 0.96, opacity: 0.45 }}
              animate={{
                scale: [1.0, 1.1 + clampedAudioVolume * 0.1, 1.0],
                opacity: [0.45, 0.12 + clampedAudioVolume * 0.14, 0.45],
              }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none absolute inset-0 rounded-full bg-[#D9480F]/20"
            />
          )}

          <div
            style={
              isRecording && !prefersReducedMotion
                ? {
                    transform: `scale(${recordingRingScale.toFixed(3)})`,
                    boxShadow: recordingRingGlow,
                  }
                : undefined
            }
            className={`relative rounded-full p-4 transition-[transform,box-shadow,background-color] duration-100 ease-out ${
              isRecording
                ? `${prefersReducedMotion ? 'scale-105 ' : ''}bg-[#D9480F]/20 ring-1 ring-[#D9480F]/25`
                : 'bg-[#D9480F]/10 ring-1 ring-[#D9480F]/15'
            }`}
          >
            <div
              className={`rounded-full p-3 ring-1 ${
                isRecording
                  ? 'bg-[#D9480F]/30 ring-[#D9480F]/30'
                  : 'bg-[#D9480F]/15 ring-[#D9480F]/15'
              }`}
            >
              <motion.button
                type="button"
                onPointerDown={onMicPointerDown}
                onPointerUp={onMicPointerUp}
                onPointerCancel={onMicPointerCancel}
                onKeyDown={(e) => {
                  if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && !isButtonDisabled) {
                    e.preventDefault();
                    onMicPointerDown();
                  }
                }}
                onKeyUp={(e) => {
                  if ((e.key === ' ' || e.key === 'Enter') && !isButtonDisabled) {
                    e.preventDefault();
                    onMicPointerUp();
                  }
                }}
                onContextMenu={(e) => e.preventDefault()}
                disabled={isButtonDisabled}
                aria-label={resolvedAriaLabel}
                whileTap={
                  prefersReducedMotion || isButtonDisabled
                    ? undefined
                    : { scale: 0.95 }
                }
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 450, damping: 28 }
                }
                className={`relative flex h-36 w-36 select-none flex-col items-center justify-center rounded-full text-white shadow-[0_14px_30px_-6px_rgba(217,72,15,0.55)] transition-colors touch-none disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1F2933] ${
                  isRecording
                    ? 'bg-[#B83B0A]'
                    : isProcessing
                      ? 'bg-[#1F2933]'
                      : 'bg-[#D9480F] hover:bg-[#B83B0A]'
                }`}
              >
                {isRecording ? (
                  <Square className="h-10 w-10 fill-current" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Mic className="h-11 w-11" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span className="mt-2 text-base font-bold leading-tight">
                  {isRecording
                    ? recordingLabel
                    : isProcessing
                      ? processingLabel
                      : idleLabel}
                </span>
              </motion.button>
            </div>
          </div>
        </div>
      </div>

      {/* Always-visible Kokonut Reactive Voicebar */}
      <div className="mt-4">
        <ReactiveVoiceBar
          status={status}
          levels={audioLevels}
          volume={audioVolume}
          elapsedSeconds={elapsedSeconds}
          tapLocked={tapLocked}
          variant="studio"
          barCount={waveformBars}
        />
      </div>

      {/* Cancel Recording Control */}
      <AnimatePresence>
        {isRecording && onCancel && (
          <motion.div
            key="voice-recording-controls"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={prefersReducedMotion ? { duration: 0.01 } : { duration: 0.2 }}
            className="mt-3 flex justify-center"
          >
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[16px] border border-[#1F2933]/10 bg-[#FFF8EF] px-4 py-2 text-sm font-semibold text-[#6B7280] transition-colors hover:bg-stone-100 hover:text-[#1F2933]"
            >
              <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>{cancelLabel}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {helperText && (
        <div className="mt-4 text-sm font-medium text-[#6B7280]">{helperText}</div>
      )}

      {samplesSlot && <div className="mt-4 min-w-0">{samplesSlot}</div>}

      {!micSupported && (
        <div className="mt-4 rounded-[18px] border border-[#1F2933]/10 bg-[#FFF8EF] p-3.5 text-left text-sm font-semibold text-[#1F2933]">
          Microphone recording is not supported in this browser. Use the typed box below — it talks to the exact same Gemini agent.
        </div>
      )}

      {inlineFlowSlot && (
        <div className="mt-5 min-w-0 border-t border-[#1F2933]/[0.08] pt-4 text-left">
          {inlineFlowSlot}
        </div>
      )}

      {footerSlot}
    </div>
  );
};
