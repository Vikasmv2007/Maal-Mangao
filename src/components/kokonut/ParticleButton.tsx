import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

export type ParticleButtonVariant = 'saffron' | 'green' | 'ink' | 'neutral';

export interface ParticleButtonProps
  extends Omit<
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    | 'onDrag'
    | 'onDragStart'
    | 'onDragEnd'
    | 'onDragCapture'
    | 'onAnimationStart'
    | 'onAnimationEnd'
  > {
  variant?: ParticleButtonVariant;
  success?: boolean;
  successLabel?: React.ReactNode;
  icon?: React.ReactNode;
  loading?: boolean;
  burstOnClick?: boolean;
  particleCount?: number;
  showCheckmark?: boolean;
}

const VARIANT_CLASSES: Record<ParticleButtonVariant, string> = {
  saffron:
    'bg-[#D9480F] text-white shadow-sm hover:bg-[#B83B0A] disabled:opacity-50',
  green:
    'bg-[#2F9E44] text-white shadow-sm hover:bg-[#278539] disabled:opacity-50',
  ink:
    'bg-[#1F2933] text-white shadow-sm hover:bg-[#1F2933]/90 disabled:opacity-50',
  neutral:
    'border border-stone-200 bg-white text-[#1F2933] shadow-xs hover:bg-stone-50 disabled:opacity-50',
};

const PARTICLE_PALETTES: Record<ParticleButtonVariant, readonly string[]> = {
  saffron: ['#D9480F', '#B83B0A', '#FFF8EF'],
  green: ['#2F9E44', '#278539', '#FFF8EF'],
  ink: ['#1F2933', '#6B7280', '#D9480F'],
  neutral: ['#D9480F', '#2F9E44', '#1F2933'],
};

const DrawnCheckmark: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="h-5 w-5 shrink-0"
    aria-hidden="true"
  >
    <motion.path
      d="M5 13l4 4L19 7"
      initial={reducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
      animate={{ pathLength: 1 }}
      transition={
        reducedMotion
          ? { duration: 0 }
          : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
      }
    />
  </svg>
);

export const ParticleButton: React.FC<ParticleButtonProps> = ({
  variant = 'saffron',
  success = false,
  successLabel,
  icon,
  loading = false,
  burstOnClick = false,
  particleCount = 10,
  showCheckmark = true,
  className = '',
  children,
  disabled,
  type = 'button',
  onClick,
  ...rest
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [burstKey, setBurstKey] = useState(0);
  const [showParticles, setShowParticles] = useState(false);
  const prevSuccessRef = useRef(success);
  const timerRef = useRef<number | null>(null);

  const triggerBurst = () => {
    if (prefersReducedMotion) return;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    setBurstKey((k) => k + 1);
    setShowParticles(true);
    timerRef.current = window.setTimeout(() => {
      setShowParticles(false);
      timerRef.current = null;
    }, 650);
  };

  useEffect(() => {
    if (success && !prevSuccessRef.current) {
      triggerBurst();
    }
    prevSuccessRef.current = success;
  }, [success]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const palette = PARTICLE_PALETTES[variant];
  const isDisabled = Boolean(disabled || loading);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (isDisabled) return;
    if (burstOnClick) {
      triggerBurst();
    }
    onClick?.(e);
  };

  return (
    <motion.button
      type={type}
      disabled={isDisabled}
      onClick={handleClick}
      whileTap={
        prefersReducedMotion || isDisabled ? undefined : { scale: 0.97 }
      }
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : { type: 'spring', stiffness: 500, damping: 30 }
      }
      className={`relative inline-flex items-center justify-center gap-2 overflow-visible rounded-[20px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9480F] ${VARIANT_CLASSES[variant]} ${className}`.trim()}
      {...rest}
    >
      <AnimatePresence>
        {showParticles && !prefersReducedMotion && (
          <span
            key={burstKey}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
          >
            {Array.from({ length: particleCount }).map((_, idx) => {
              const angle = (idx / particleCount) * Math.PI * 2;
              const distance = idx % 2 === 0 ? 34 : 24;
              const tx = Math.cos(angle) * distance;
              const ty = Math.sin(angle) * distance;
              const color = palette[idx % palette.length];
              return (
                <motion.span
                  key={idx}
                  initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
                  animate={{ x: tx, y: ty, scale: [0.6, 1.15, 0], opacity: [1, 1, 0] }}
                  exit={{ opacity: 0 }}
                  transition={{
                    duration: 0.55,
                    ease: [0.16, 1, 0.3, 1],
                    delay: (idx % 3) * 0.02,
                  }}
                  style={{ backgroundColor: color }}
                  className="absolute h-2 w-2 rounded-full shadow-xs"
                />
              );
            })}
          </span>
        )}
      </AnimatePresence>

      {success && showCheckmark ? (
        <DrawnCheckmark reducedMotion={Boolean(prefersReducedMotion)} />
      ) : (
        icon && <span className="inline-flex shrink-0 items-center">{icon}</span>
      )}

      <span>{success && successLabel !== undefined ? successLabel : children}</span>
    </motion.button>
  );
};
