import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react';

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const;
const HEIGHT = 58;
const INSET = 4;
const THUMB = HEIGHT - INSET * 2;
const COMMIT_AT = 0.9;
const FLICK_SPEED = 900;
const FLICK_FROM = 0.45;
const OVERDRAG = 8;
const TAP_SLOP = 4;

export type SlideToConfirmTone = 'green' | 'saffron' | 'ink';

export interface SlideToConfirmProps {
  label?: string;
  confirmingLabel?: string;
  doneLabel?: string;
  onConfirm?: () => Promise<unknown> | unknown;
  resetAfter?: number | null;
  disabled?: boolean;
  tone?: SlideToConfirmTone;
  className?: string;
}

type Phase = 'idle' | 'dragging' | 'confirming' | 'done';

const TONE_CLASSES: Record<SlideToConfirmTone, { fill: string }> = {
  green: { fill: 'bg-[#2F9E44]' },
  saffron: { fill: 'bg-[#D9480F]' },
  ink: { fill: 'bg-[#1F2933]' },
};

const wait = (ms: number) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, ms));

function band(raw: number, max: number) {
  if (raw > max) {
    return max + OVERDRAG * (1 - Math.exp(-(raw - max) / 40));
  }
  if (raw < 0) {
    return -OVERDRAG * (1 - Math.exp(raw / 40));
  }
  return raw;
}

export const SlideToConfirm: React.FC<SlideToConfirmProps> = ({
  label = 'Slide to confirm',
  confirmingLabel = 'Working',
  doneLabel = 'Done',
  onConfirm = () => wait(900),
  resetAfter = 2600,
  disabled = false,
  tone = 'green',
  className = '',
}) => {
  const [phase, setPhase] = useState<Phase>('idle');
  const [armed, setArmed] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef({ pointer: 0, from: 0, moved: false });
  const runRef = useRef(0);
  const confirmRef = useRef(onConfirm);
  confirmRef.current = onConfirm;

  const x = useMotionValue(0);
  const width = useMotionValue(0);
  const cover = useMotionValue(0);

  const max = () => Math.max(0, width.get() - THUMB - INSET * 2);

  const fillClip = useTransform(
    [x, width, cover],
    ([value, total, covered]: number[]) =>
      `inset(0px ${(1 - covered) * Math.max(0, total - value - INSET - THUMB / 2)}px 0px 0px round ${HEIGHT}px)`
  );
  const fillOpacity = useTransform(x, (value) => Math.min(1, value / 20));
  const labelOpacity = useTransform([x, width], ([value, total]: number[]) => {
    const progress = value / Math.max(1, total - THUMB - INSET * 2);
    return Math.max(0, 1 - progress * 0.55);
  });

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const observer = new ResizeObserver(() => {
      const before = width.get();
      width.set(track.offsetWidth);
      if (before > 0 && x.get() >= before - THUMB - INSET * 2) {
        x.set(track.offsetWidth - THUMB - INSET * 2);
      }
    });
    observer.observe(track);
    return () => observer.disconnect();
  }, [width, x]);

  useEffect(
    () => () => {
      runRef.current += 1;
    },
    []
  );

  const spring = (velocity = 0) =>
    prefersReducedMotion
      ? { duration: 0.15, ease: EASE_OUT }
      : { type: 'spring' as const, stiffness: 520, damping: 42, velocity };

  const settleBack = (velocity = 0) => {
    setArmed(false);
    setPhase('idle');
    animate(cover, 0, {
      duration: prefersReducedMotion ? 0 : 0.3,
      ease: EASE_OUT,
    });
    animate(x, 0, spring(velocity));
  };

  const rewind = () => {
    setArmed(false);
    setPhase('idle');
    const duration = prefersReducedMotion ? 0 : 0.6;
    animate(cover, 0, { duration: duration * 0.6, ease: EASE_OUT });
    animate(x, 0, { duration, ease: EASE_IN_OUT });
  };

  const commit = async (velocity: number, glide = false) => {
    const run = ++runRef.current;
    const alive = () => runRef.current === run;
    setPhase('confirming');
    setArmed(true);

    const landing = animate(
      x,
      max(),
      glide && !prefersReducedMotion
        ? { duration: 0.42, ease: EASE_IN_OUT }
        : spring(velocity)
    );
    const flooding = animate(cover, 1, {
      duration: prefersReducedMotion ? 0 : 0.36,
      ease: EASE_OUT,
    });

    try {
      await Promise.all([confirmRef.current(), wait(800), landing, flooding]);
    } catch {
      if (alive()) {
        settleBack();
      }
      return;
    }
    if (!alive()) {
      return;
    }
    setPhase('done');
    if (resetAfter === null) {
      return;
    }
    await wait(resetAfter);
    if (alive()) {
      rewind();
    }
  };

  const onPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || phase !== 'idle' || event.button !== 0) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    x.stop();
    dragRef.current = { pointer: event.clientX, from: x.get(), moved: false };
    setPhase('dragging');
  };

  const onPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (phase !== 'dragging') {
      return;
    }
    const drag = dragRef.current;
    const delta = event.clientX - drag.pointer;
    if (Math.abs(delta) > TAP_SLOP) {
      drag.moved = true;
    }
    const raw = drag.from + delta;
    x.set(band(raw, max()));
    const isArmed = raw >= max() * COMMIT_AT;
    if (isArmed !== armed) {
      setArmed(isArmed);
    }
  };

  const onPointerUp = () => {
    if (phase !== 'dragging') {
      return;
    }
    if (!dragRef.current.moved) {
      setPhase('idle');
      return;
    }
    const velocity = x.getVelocity();
    const progress = x.get() / Math.max(1, max());
    const flicked = velocity > FLICK_SPEED && progress > FLICK_FROM;
    if (progress >= COMMIT_AT || flicked) {
      commit(velocity);
    } else {
      settleBack(velocity);
    }
  };

  const onClick = async (event: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled || phase !== 'idle') {
      return;
    }
    if (event.detail === 0) {
      commit(0, true);
      return;
    }
    if (dragRef.current.moved || prefersReducedMotion) {
      return;
    }
    await animate(x, 28, { duration: 0.18, ease: EASE_OUT });
    if (phase === 'idle') {
      animate(x, 0, spring());
    }
  };

  const done = phase === 'done';
  const busy = phase === 'confirming';
  let stage = 'slide';
  let stageLabel = label;
  if (busy) {
    stage = 'busy';
    stageLabel = `${confirmingLabel}…`;
  } else if (done) {
    stage = 'done';
    stageLabel = doneLabel;
  }
  const toneClasses = TONE_CLASSES[tone];

  return (
    <div
      className={`relative w-full select-none ${className}`.trim()}
      data-phase={phase}
    >
      <motion.div
        ref={trackRef}
        className={`relative overflow-hidden rounded-full border border-[#1F2933]/12 bg-[#1F2933]/[0.06] ${
          disabled ? 'opacity-60' : ''
        }`}
        style={{ height: HEIGHT }}
      >
        <motion.span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center whitespace-nowrap pl-6 text-sm font-bold text-[#6B7280]"
          style={{ opacity: labelOpacity }}
        >
          {label}
        </motion.span>

        <motion.div
          aria-hidden="true"
          className={`absolute inset-0 transition-colors duration-300 ease-out motion-reduce:transition-none ${
            done ? 'bg-[#2F9E44]' : toneClasses.fill
          }`}
          style={{ clipPath: fillClip, opacity: fillOpacity }}
        >
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              className={`absolute inset-0 flex items-center justify-center gap-2 whitespace-nowrap text-sm font-bold text-white ${
                phase === 'idle' || phase === 'dragging' ? 'pl-6' : 'pr-6'
              }`}
              exit={{ opacity: 0, y: -8, filter: 'blur(2px)' }}
              initial={{ opacity: 0, y: 8, filter: 'blur(2px)' }}
              key={stage}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.26, ease: EASE_OUT }
              }
            >
              {stageLabel}
            </motion.span>
          </AnimatePresence>
        </motion.div>

        <motion.button
          type="button"
          aria-disabled={disabled || phase !== 'idle'}
          aria-label={`${label}. Press Enter to confirm.`}
          className={`absolute flex touch-none items-center justify-center rounded-full bg-white text-[#1F2933] shadow-[0_1px_2px_rgba(31,41,51,0.12),0_0_0_1px_rgba(31,41,51,0.06)] outline-none focus-visible:ring-2 focus-visible:ring-[#D9480F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFF8EF] ${
            phase === 'idle' && !disabled ? 'cursor-grab' : ''
          } ${phase === 'dragging' ? 'cursor-grabbing' : ''}`}
          onClick={onClick}
          onPointerCancel={onPointerUp}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          style={{
            x,
            left: INSET - 1,
            top: INSET - 1,
            width: THUMB,
            height: THUMB,
          }}
        >
          <span className="relative h-5 w-5">
            <ArrowRight
              aria-hidden="true"
              className={`absolute inset-0 h-5 w-5 transition-[opacity,translate,filter] duration-200 ease-out motion-reduce:transition-none ${
                armed && !busy && !done ? 'translate-x-0.5 text-[#2F9E44]' : ''
              } ${busy || done ? 'translate-x-1.5 opacity-0 blur-[2px]' : ''}`}
              strokeWidth={2.25}
            />
            <Check
              aria-hidden="true"
              className={`absolute inset-0 h-5 w-5 text-[#2F9E44] transition-[opacity,scale,filter] duration-200 ease-out motion-reduce:transition-none ${
                done ? 'scale-100 opacity-100' : 'scale-50 opacity-0 blur-[2px]'
              }`}
              strokeWidth={2.5}
            />
            <svg
              aria-hidden="true"
              className={`absolute -inset-0.5 h-6 w-6 animate-spin text-[#2F9E44] transition-opacity duration-200 [animation-duration:700ms] ${
                busy ? 'opacity-100 delay-100' : 'opacity-0 [animation-play-state:paused]'
              }`}
              viewBox="0 0 24 24"
            >
              <circle
                className="stroke-[#1F2933]/15"
                cx="12"
                cy="12"
                fill="none"
                r="9"
                strokeWidth="2.5"
              />
              <circle
                className="stroke-current"
                cx="12"
                cy="12"
                fill="none"
                r="9"
                strokeDasharray="14 43"
                strokeLinecap="round"
                strokeWidth="2.5"
              />
            </svg>
          </span>
        </motion.button>
      </motion.div>

      <span aria-live="polite" className="sr-only">
        {busy && `${confirmingLabel}…`}
        {done && doneLabel}
      </span>
    </div>
  );
};
