import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

export interface CountRollProps {
  value: number | string;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  direction?: 'up' | 'down' | 'auto';
  className?: string;
  digitClassName?: string;
}

/**
 * Animated vertical number roll using `AnimatePresence mode="popLayout"`
 * and `tabular-nums`, with instant static fallback under reduced motion.
 */
export const CountRoll: React.FC<CountRollProps> = ({
  value,
  prefix,
  suffix,
  direction = 'auto',
  className = '',
  digitClassName = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [prevValue, setPrevValue] = useState(value);
  const [autoDir, setAutoDir] = useState<'up' | 'down'>('up');

  if (value !== prevValue) {
    if (typeof value === 'number' && typeof prevValue === 'number') {
      setAutoDir(value >= prevValue ? 'up' : 'down');
    } else {
      setAutoDir('up');
    }
    setPrevValue(value);
  }

  const effectiveDir = direction === 'auto' ? autoDir : direction;
  const enterY = effectiveDir === 'up' ? 8 : -8;

  if (prefersReducedMotion) {
    return (
      <span className={`inline-flex items-baseline tabular-nums ${className}`.trim()}>
        {prefix}
        <span className={digitClassName}>{value}</span>
        {suffix}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-baseline overflow-hidden tabular-nums ${className}`.trim()}
    >
      {prefix}
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={String(value)}
          initial={{ y: enterY, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -enterY, opacity: 0 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          className={`inline-block ${digitClassName}`.trim()}
        >
          {value}
        </motion.span>
      </AnimatePresence>
      {suffix}
    </span>
  );
};
