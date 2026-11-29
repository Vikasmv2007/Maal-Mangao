import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

export type MarkerTextVariant = 'highlight' | 'underline';

export interface MarkerTextProps {
  children: React.ReactNode;
  variant?: MarkerTextVariant;
  delay?: number;
  duration?: number;
  className?: string;
  markerClassName?: string;
}

/**
 * Animated saffron highlighter / underline stroke behind key copy.
 */
export const MarkerText: React.FC<MarkerTextProps> = ({
  children,
  variant = 'highlight',
  delay = 0.12,
  duration = 0.55,
  className = '',
  markerClassName = '',
}) => {
  const prefersReducedMotion = useReducedMotion();

  const variantClasses =
    variant === 'underline'
      ? 'inset-x-0 -bottom-0.5 h-[3px] rounded-full bg-[#D9480F]/75'
      : 'inset-x-[-2px] bottom-0.5 h-[0.42em] rounded-sm bg-[#D9480F]/18';

  return (
    <span className={`relative z-0 inline-block ${className}`.trim()}>
      <span className="relative z-10">{children}</span>
      <motion.span
        aria-hidden="true"
        initial={prefersReducedMotion ? { scaleX: 1 } : { scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration, delay, ease: [0.22, 1, 0.36, 1] }
        }
        className={`pointer-events-none absolute -z-10 origin-left ${variantClasses} ${markerClassName}`.trim()}
      />
    </span>
  );
};
