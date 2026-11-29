import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export type HoldButtonVariant = 'danger' | 'saffron' | 'ink' | 'green';

export interface HoldButtonProps {
  onConfirm: () => void;
  children: React.ReactNode;
  icon?: React.ReactNode;
  holdingLabel?: string;
  completedLabel?: string;
  tapHintLabel?: string;
  confirmTapLabel?: string;
  holdDurationMs?: number;
  resetDelayMs?: number;
  variant?: HoldButtonVariant;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}

const VARIANT_MAP: Record<
  HoldButtonVariant,
  {
    base: string;
    fillBg: string;
    barBg: string;
  }
> = {
  danger: {
    base: 'border border-[#D9480F]/25 bg-white text-[#D9480F] hover:bg-red-50',
    fillBg: 'bg-[#D9480F]/12',
    barBg: 'bg-[#D9480F]',
  },
  saffron: {
    base: 'border border-[#D9480F]/25 bg-[#D9480F]/10 text-[#D9480F] hover:bg-[#D9480F]/15',
    fillBg: 'bg-[#D9480F]/15',
    barBg: 'bg-[#D9480F]',
  },
  ink: {
    base: 'border border-stone-200 bg-[#FFF8EF] text-[#1F2933] hover:bg-stone-100',
    fillBg: 'bg-[#1F2933]/10',
    barBg: 'bg-[#1F2933]',
  },
  green: {
    base: 'border border-[#2F9E44]/25 bg-[#2F9E44]/10 text-[#2F9E44] hover:bg-[#2F9E44]/15',
    fillBg: 'bg-[#2F9E44]/15',
    barBg: 'bg-[#2F9E44]',
  },
};

export const HoldButton: React.FC<HoldButtonProps> = ({
  onConfirm,
  children,
  icon,
  holdingLabel = 'Hold to confirm...',
  completedLabel = 'Confirmed',
  tapHintLabel = 'Keep holding to confirm',
  confirmTapLabel = 'Press again to confirm',
  holdDurationMs = 950,
  resetDelayMs = 1100,
  variant = 'danger',
  disabled = false,
  ariaLabel,
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [progress, setProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [keyboardArmed, setKeyboardArmed] = useState(false);

  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const completedRef = useRef(false);
  const suppressNextClickRef = useRef(false);
  const hintTimerRef = useRef<number | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const armedTimerRef = useRef<number | null>(null);

  const stopAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopAnimation();
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
      if (armedTimerRef.current !== null) window.clearTimeout(armedTimerRef.current);
    };
  }, [stopAnimation]);

  const finishHold = useCallback(() => {
    stopAnimation();
    completedRef.current = true;
    setIsHolding(false);
    setProgress(1);
    setCompleted(true);
    setShowHint(false);
    setKeyboardArmed(false);
    onConfirm();
    if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
    resetTimerRef.current = window.setTimeout(() => {
      completedRef.current = false;
      setCompleted(false);
      setProgress(0);
    }, resetDelayMs);
  }, [onConfirm, resetDelayMs, stopAnimation]);

  const startHold = useCallback(() => {
    if (disabled || completedRef.current) return;
    stopAnimation();
    setShowHint(false);
    setIsHolding(true);
    startTimeRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTimeRef.current;
      const next = Math.min(1, elapsed / holdDurationMs);
      setProgress(next);
      if (next >= 1) {
        finishHold();
      } else {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [disabled, finishHold, holdDurationMs, stopAnimation]);

  const cancelHold = useCallback(
    (showTapHint: boolean) => {
      if (!isHolding || completedRef.current) return;
      stopAnimation();
      setIsHolding(false);
      setProgress(0);
      if (showTapHint) {
        setShowHint(true);
        if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
        hintTimerRef.current = window.setTimeout(() => setShowHint(false), 1800);
      }
    },
    [isHolding, stopAnimation]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled || completedRef.current) return;
    if (e.key !== ' ' && e.key !== 'Enter') return;
    if (e.repeat) return;
    e.preventDefault();
    suppressNextClickRef.current = true;

    if (keyboardArmed) {
      finishHold();
      return;
    }

    startHold();
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (completedRef.current) return;
    if (isHolding) {
      cancelHold(false);
      setKeyboardArmed(true);
      if (armedTimerRef.current !== null) window.clearTimeout(armedTimerRef.current);
      armedTimerRef.current = window.setTimeout(() => setKeyboardArmed(false), 3500);
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    // Accessible fallback for switch/screen-reader/non-pointer activation (detail === 0)
    if (disabled || completedRef.current) return;
    if (e.detail !== 0) return;
    if (keyboardArmed) {
      finishHold();
    } else {
      setKeyboardArmed(true);
      if (armedTimerRef.current !== null) window.clearTimeout(armedTimerRef.current);
      armedTimerRef.current = window.setTimeout(() => setKeyboardArmed(false), 3500);
    }
  };

  const styles = VARIANT_MAP[variant];

  return (
    <motion.button
      type="button"
      disabled={disabled}
      aria-label={ariaLabel}
      aria-pressed={isHolding || keyboardArmed}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        startHold();
      }}
      onPointerUp={() => cancelHold(progress > 0 && progress < 1)}
      onPointerLeave={() => cancelHold(false)}
      onPointerCancel={() => cancelHold(false)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onClick={handleClick}
      whileTap={prefersReducedMotion || disabled ? undefined : { scale: 0.98 }}
      className={`relative inline-flex select-none items-center justify-center gap-2 overflow-hidden rounded-[20px] px-4 py-3 text-sm font-semibold shadow-xs transition-colors touch-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9480F] disabled:opacity-50 ${styles.base} ${className}`.trim()}
    >
      {/* Animated fill overlay */}
      <span
        aria-hidden="true"
        style={{
          transform: `scaleX(${progress})`,
          transformOrigin: 'left center',
          transition: isHolding || prefersReducedMotion ? 'none' : 'transform 220ms ease-out',
        }}
        className={`pointer-events-none absolute inset-0 ${styles.fillBg}`}
      />

      {/* Crisp bottom progress indicator */}
      <span
        aria-hidden="true"
        style={{
          transform: `scaleX(${progress})`,
          transformOrigin: 'left center',
          transition: isHolding || prefersReducedMotion ? 'none' : 'transform 220ms ease-out',
        }}
        className={`pointer-events-none absolute bottom-0 left-0 right-0 h-1 ${styles.barBg}`}
      />

      <span className="relative z-10 inline-flex items-center gap-2">
        {completed ? (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4 shrink-0"
            aria-hidden="true"
          >
            <motion.path
              d="M5 13l4 4L19 7"
              initial={prefersReducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.25 }}
            />
          </svg>
        ) : (
          icon && <span className="inline-flex shrink-0 items-center">{icon}</span>
        )}
        <span>
          {completed
            ? completedLabel
            : isHolding
              ? holdingLabel
              : keyboardArmed
                ? confirmTapLabel
                : showHint
                  ? tapHintLabel
                  : children}
        </span>
      </span>
    </motion.button>
  );
};
