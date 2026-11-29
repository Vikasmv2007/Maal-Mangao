import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

export interface DynamicTextProps {
  text?: string;
  texts?: string[];
  intervalMs?: number;
  loop?: boolean;
  as?: 'span' | 'p' | 'h1' | 'h2' | 'h3' | 'div';
  direction?: 'up' | 'down';
  prefix?: React.ReactNode;
  className?: string;
}

export const DynamicText: React.FC<DynamicTextProps> = ({
  text,
  texts,
  intervalMs = 2600,
  loop = true,
  as = 'span',
  direction = 'up',
  prefix,
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const isArrayMode = Array.isArray(texts) && texts.length > 0;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [texts?.join('|')]);

  useEffect(() => {
    if (!isArrayMode || !texts || texts.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => {
        if (prev + 1 >= texts.length) {
          return loop ? 0 : prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs, isArrayMode, loop, texts]);

  const activeText = isArrayMode
    ? texts![index % texts!.length]
    : (text ?? '');

  const Tag = as;
  const offset = direction === 'up' ? 8 : -8;

  if (prefersReducedMotion) {
    return (
      <Tag className={className}>
        {prefix}
        {activeText}
      </Tag>
    );
  }

  return (
    <Tag className={`inline-flex items-baseline gap-1.5 ${className}`.trim()}>
      {prefix}
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={activeText}
          initial={{ opacity: 0, y: offset }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -offset }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="inline-block"
        >
          {activeText}
        </motion.span>
      </AnimatePresence>
    </Tag>
  );
};
