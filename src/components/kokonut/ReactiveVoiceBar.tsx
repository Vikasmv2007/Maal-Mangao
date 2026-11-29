import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Mic, Square, X } from 'lucide-react';
import { AiTextLoading } from './AiTextLoading.tsx';

export type ReactiveVoiceBarStatus = 'idle' | 'recording' | 'processing';
export type ReactiveVoiceBarVariant = 'studio' | 'compact';

export interface ReactiveVoiceBarProps {
  status: ReactiveVoiceBarStatus;
  levels?: number[];
  volume?: number;
  elapsedSeconds?: number;
  tapLocked?: boolean;
  variant?: ReactiveVoiceBarVariant;
  barCount?: number;
  idlePrompt?: string;
  onToggle?: () => void;
  onCancel?: () => void;
  className?: string;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function formatElapsed(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function computeSymmetricEnergy(
  index: number,
  barCount: number,
  levels: number[],
  volume: number
): number {
  const center = (barCount - 1) / 2;
  const normDist = center > 0 ? Math.abs(index - center) / center : 0;

  const bandPos = normDist * Math.max(0, levels.length - 1);
  const lo = Math.floor(bandPos);
  const hi = Math.min(levels.length - 1, lo + 1);
  const frac = bandPos - lo;
  const bandLevel = clamp01((levels[lo] ?? 0) * (1 - frac) + (levels[hi] ?? 0) * frac);

  const envelope = 0.62 + 0.38 * (1 - normDist * 0.52);
  const volumeLift = volume * 0.24 * (1 - normDist * 0.6);
  return clamp01(bandLevel * envelope + volumeLift);
}

/**
 * Tactile Kokonut equalizer voicebar supporting live Web Audio spectrum,
 * hover ripple scrubbing in idle, and sweeping ink/saffron processing waves.
 */
export const ReactiveVoiceBar: React.FC<ReactiveVoiceBarProps> = ({
  status,
  levels,
  volume,
  elapsedSeconds = 0,
  tapLocked = false,
  variant = 'studio',
  barCount,
  idlePrompt,
  onToggle,
  onCancel,
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const barsContainerRef = useRef<HTMLDivElement | null>(null);
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);

  const isCompact = variant === 'compact';
  const resolvedBarCount = Math.max(
    6,
    Math.min(40, Math.round(barCount ?? (isCompact ? 14 : 22)))
  );

  useEffect(() => {
    if (status !== 'idle') {
      setHoverRatio(null);
    }
  }, [status]);

  const handleBarsPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (status !== 'idle' || prefersReducedMotion) return;
    const container = barsContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0) return;
    setHoverRatio(clamp01((e.clientX - rect.left) / rect.width));
  };

  const handleBarsPointerLeave = () => {
    setHoverRatio(null);
  };

  const hasLiveLevels = Array.isArray(levels) && levels.length > 0;
  const maxLevel = hasLiveLevels ? Math.max(...levels.map(clamp01)) : 0;
  const clampedVolume = clamp01(volume ?? 0);
  const voiceDetected =
    status === 'recording' &&
    ((hasLiveLevels && maxLevel >= 0.14) || clampedVolume >= 0.08);

  const barWidthClass = isCompact ? 'w-1' : 'w-1 sm:w-[5px]';
  const barGapClass = isCompact ? 'gap-[3px]' : 'gap-1 sm:gap-1.5';
  const barTrackHeightClass = isCompact ? 'h-7' : 'h-10';

  const resolvedIdlePrompt =
    idlePrompt ??
    (isCompact
      ? onToggle
        ? 'Tap to speak'
        : 'Ready'
      : 'Voice meter ready');

  const renderBars = () => {
    const minPx = isCompact ? 4 : 5;
    const maxPx = isCompact ? 22 : 34;
    const center = (resolvedBarCount - 1) / 2;

    return Array.from({ length: resolvedBarCount }).map((_, idx) => {
      const normDist = center > 0 ? Math.abs(idx - center) / center : 0;
      const centerWeight = 1 - normDist;

      if (status === 'idle') {
        const basePx = Math.round(minPx + centerWeight * (isCompact ? 5 : 8));
        const barRatio = (idx + 0.5) / resolvedBarCount;

        let ripple = 0;
        if (hoverRatio !== null && !prefersReducedMotion) {
          const dist = Math.abs(barRatio - hoverRatio);
          const radius = 0.24;
          if (dist < radius) {
            ripple = Math.pow(Math.cos((dist / radius) * (Math.PI / 2)), 2);
          }
        }

        const liftedPx = Math.round(basePx + ripple * (isCompact ? 11 : 18));

        if (prefersReducedMotion) {
          return (
            <span
              key={`idle-rm-${idx}`}
              style={{ height: `${basePx}px` }}
              className={`${barWidthClass} rounded-full bg-[#D9480F]/35`}
            />
          );
        }

        if (hoverRatio !== null) {
          return (
            <motion.span
              key={`idle-${idx}`}
              initial={false}
              animate={{
                height: liftedPx,
                opacity: 0.34 + ripple * 0.64,
              }}
              transition={{ duration: 0.08, ease: 'easeOut' }}
              style={{
                backgroundColor:
                  ripple > 0.45
                    ? '#D9480F'
                    : ripple > 0.12
                      ? 'rgba(217, 72, 15, 0.72)'
                      : 'rgba(217, 72, 15, 0.35)',
              }}
              className={`${barWidthClass} rounded-full`}
            />
          );
        }

        const breathPeak = basePx + (isCompact ? 2 : 3);
        return (
          <motion.span
            key={`idle-${idx}`}
            initial={false}
            animate={{
              height: [basePx, breathPeak, basePx],
              opacity: [0.3, 0.58, 0.3],
            }}
            transition={{
              duration: 2.3 + (idx % 4) * 0.28,
              repeat: Infinity,
              ease: 'easeInOut',
              delay: idx * 0.06,
            }}
            className={`${barWidthClass} rounded-full bg-[#D9480F]/45`}
          />
        );
      }

      if (status === 'recording') {
        if (hasLiveLevels) {
          const energy = computeSymmetricEnergy(
            idx,
            resolvedBarCount,
            levels!,
            clampedVolume
          );
          const barPx = Math.round(minPx + energy * (maxPx - minPx));

          return (
            <span
              key={`rec-live-${idx}`}
              style={{
                height: `${barPx}px`,
                opacity: 0.48 + energy * 0.52,
                background: 'linear-gradient(to top, #D9480F, #B83B0A)',
              }}
              className={`${barWidthClass} rounded-full ${
                prefersReducedMotion
                  ? ''
                  : 'transition-[height,opacity] duration-75 ease-out'
              }`}
            />
          );
        }

        const fallbackStaticPx = Math.round(minPx + 2 + centerWeight * (isCompact ? 4 : 6));
        if (prefersReducedMotion) {
          return (
            <span
              key={`rec-rm-${idx}`}
              style={{
                height: `${fallbackStaticPx}px`,
                background: 'linear-gradient(to top, #D9480F, #B83B0A)',
              }}
              className={`${barWidthClass} rounded-full opacity-70`}
            />
          );
        }

        const gentlePeakPx = Math.round(minPx + 4 + centerWeight * (isCompact ? 5 : 8));
        return (
          <motion.span
            key={`rec-idle-${idx}`}
            initial={false}
            animate={{
              height: [minPx + 1, gentlePeakPx, minPx + 1],
              opacity: [0.48, 0.82, 0.48],
            }}
            transition={{
              duration: 1.05 + (idx % 3) * 0.16,
              repeat: Infinity,
              repeatType: 'reverse',
              ease: 'easeInOut',
              delay: Math.abs(idx - center) * 0.06,
            }}
            style={{
              background: 'linear-gradient(to top, #D9480F, #B83B0A)',
            }}
            className={`${barWidthClass} rounded-full`}
          />
        );
      }

      // status === 'processing'
      const procMinPx = isCompact ? 5 : 6;
      const procPeakPx = isCompact ? 18 : 26;

      if (prefersReducedMotion) {
        const staticProcPx = Math.round(procMinPx + 4 + centerWeight * (isCompact ? 6 : 10));
        return (
          <span
            key={`proc-rm-${idx}`}
            style={{ height: `${staticProcPx}px` }}
            className={`${barWidthClass} rounded-full ${
              idx % 2 === 0 ? 'bg-[#1F2933]/65' : 'bg-[#D9480F]/65'
            }`}
          />
        );
      }

      return (
        <motion.span
          key={`proc-${idx}`}
          initial={false}
          animate={{
            height: [procMinPx, procPeakPx, procMinPx],
            backgroundColor: [
              'rgba(31, 41, 51, 0.25)',
              '#1F2933',
              '#D9480F',
              'rgba(31, 41, 51, 0.25)',
            ],
          }}
          transition={{
            duration: 1.25,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: idx * 0.055,
          }}
          className={`${barWidthClass} rounded-full`}
        />
      );
    });
  };

  if (isCompact) {
    return (
      <div
        className={`surface-inset flex items-center justify-between gap-2.5 rounded-full px-3 py-1.5 transition-colors ${
          status === 'recording'
            ? 'border-[#D9480F]/30'
            : status === 'processing'
              ? 'border-[#1F2933]/15'
              : ''
        } ${className}`.trim()}
      >
        {/* Left status / trigger control */}
        <div className="flex min-w-0 items-center gap-2">
          {status === 'idle' && onToggle ? (
            <button
              type="button"
              onClick={onToggle}
              aria-label={resolvedIdlePrompt}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#D9480F] text-white transition-colors hover:bg-[#B83B0A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F2933]"
            >
              <Mic className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
            </button>
          ) : (
            <span className="relative inline-flex h-2.5 w-2.5 shrink-0 items-center justify-center">
              {status === 'recording' && !prefersReducedMotion && (
                <motion.span
                  aria-hidden="true"
                  animate={{ scale: [1, 1.9, 1], opacity: [0.7, 0, 0.7] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                  className={`absolute inset-0 rounded-full ${
                    voiceDetected ? 'bg-[#2F9E44]/40' : 'bg-[#D9480F]/40'
                  }`}
                />
              )}
              <span
                aria-hidden="true"
                className={`relative h-2 w-2 rounded-full ${
                  status === 'recording'
                    ? voiceDetected
                      ? 'bg-[#2F9E44]'
                      : 'bg-[#D9480F]'
                    : status === 'processing'
                      ? 'bg-[#1F2933]'
                      : 'bg-[#D9480F]/75'
                }`}
              />
            </span>
          )}

          {status === 'idle' && (
            <span className="truncate text-xs font-semibold text-[#6B7280]">
              {resolvedIdlePrompt}
            </span>
          )}

          {status === 'recording' && (
            <div className="flex min-w-0 items-center gap-1.5">
              <span
                className={`truncate text-xs font-semibold ${
                  voiceDetected ? 'text-[#2F9E44]' : 'text-[#1F2933]'
                }`}
              >
                {voiceDetected ? 'Voice detected' : 'Listening...'}
              </span>
              <span
                aria-live="off"
                className="shrink-0 rounded-full bg-[#D9480F]/10 px-1.5 py-0.5 text-[11px] font-bold text-[#D9480F] tabular-nums"
              >
                {formatElapsed(elapsedSeconds)}
              </span>
            </div>
          )}

          {status === 'processing' && (
            <AiTextLoading
              texts={['Processing...', 'Matching item...']}
              className="min-w-0"
              textClassName="truncate text-xs leading-snug"
            />
          )}
        </div>

        {/* Equalizer Strip */}
        <div
          ref={barsContainerRef}
          onPointerMove={handleBarsPointerMove}
          onPointerEnter={handleBarsPointerMove}
          onPointerLeave={handleBarsPointerLeave}
          onPointerCancel={handleBarsPointerLeave}
          aria-hidden="true"
          className={`flex shrink-0 items-center justify-center ${barTrackHeightClass} ${barGapClass} ${
            status === 'idle' ? 'cursor-pointer px-1' : 'px-0.5'
          }`}
        >
          {renderBars()}
        </div>

        {/* Compact Recording Controls */}
        {status === 'recording' && (onToggle || onCancel) && (
          <div className="flex shrink-0 items-center gap-1.5">
            {onToggle && (
              <button
                type="button"
                onClick={onToggle}
                aria-label="Stop recording"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#B83B0A] text-white transition-colors hover:bg-[#D9480F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F2933]"
              >
                <Square className="h-3.5 w-3.5 fill-current" strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                aria-label="Cancel recording"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#1F2933]/12 bg-white text-[#6B7280] transition-colors hover:bg-stone-100 hover:text-[#1F2933] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F2933]"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  // variant === 'studio'
  return (
    <div
      className={`surface-inset rounded-[20px] px-4 py-3 transition-colors ${
        status === 'recording'
          ? 'border-[#D9480F]/28'
          : status === 'processing'
            ? 'border-[#1F2933]/14'
            : ''
      } ${className}`.trim()}
    >
      {/* Top Telemetry / Prompt Strip */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span className="relative inline-flex h-2.5 w-2.5 shrink-0 items-center justify-center">
            {status === 'recording' && !prefersReducedMotion && (
              <motion.span
                aria-hidden="true"
                animate={{ scale: [1, 1.85, 1], opacity: [0.68, 0, 0.68] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                className={`absolute inset-0 rounded-full ${
                  voiceDetected ? 'bg-[#2F9E44]/40' : 'bg-[#D9480F]/35'
                }`}
              />
            )}
            <span
              aria-hidden="true"
              className={`relative h-2 w-2 rounded-full ${
                status === 'recording'
                  ? voiceDetected
                    ? 'bg-[#2F9E44]'
                    : 'bg-[#D9480F]'
                  : status === 'processing'
                    ? 'bg-[#1F2933]'
                    : 'bg-[#D9480F]/65'
              }`}
            />
          </span>

          {status === 'recording' ? (
            <span
              className={`truncate font-semibold ${
                voiceDetected ? 'text-[#2F9E44]' : 'text-[#1F2933]'
              }`}
            >
              {voiceDetected ? 'Voice detected' : 'Listening...'}
            </span>
          ) : status === 'processing' ? (
            <span className="truncate font-semibold text-[#1F2933]">
              Analyzing voice...
            </span>
          ) : (
            <span className="truncate font-semibold text-[#6B7280]">
              {resolvedIdlePrompt}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {status === 'recording' && (
            <>
              {tapLocked && (
                <span className="hidden rounded-full border border-[#D9480F]/20 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#6B7280] sm:inline-flex">
                  Tap lock
                </span>
              )}
              <span
                aria-live="off"
                className="rounded-full bg-[#D9480F]/10 px-2.5 py-0.5 text-xs font-bold text-[#D9480F] tabular-nums"
              >
                {formatElapsed(elapsedSeconds)}
              </span>
            </>
          )}

          {status === 'idle' && onToggle && (
            <button
              type="button"
              onClick={onToggle}
              className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full bg-[#D9480F] px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#B83B0A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F2933]"
            >
              <Mic className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden="true" />
              <span>Speak</span>
            </button>
          )}
        </div>
      </div>

      {/* Horizontal Interactive / Live Equalizer Strip */}
      <div
        ref={barsContainerRef}
        onPointerMove={handleBarsPointerMove}
        onPointerEnter={handleBarsPointerMove}
        onPointerLeave={handleBarsPointerLeave}
        onPointerCancel={handleBarsPointerLeave}
        aria-hidden="true"
        className={`mt-2 flex items-center justify-center ${barTrackHeightClass} ${barGapClass} ${
          status === 'idle' ? 'cursor-pointer' : ''
        }`}
      >
        {renderBars()}
      </div>
    </div>
  );
};
