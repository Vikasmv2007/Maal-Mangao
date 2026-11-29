import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

export interface AiTextLoadingProps {
  texts?: string[];
  text?: string;
  intervalMs?: number;
  className?: string;
  textClassName?: string;
}

const DEFAULT_TEXTS = [
  'Gemini samajh raha hai...',
  'Checking kirana catalog...',
  'Updating stock note...',
];

export const AiTextLoading: React.FC<AiTextLoadingProps> = ({
  texts,
  text,
  intervalMs = 1700,
  className = '',
  textClassName = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const resolvedTexts =
    texts && texts.length > 0 ? texts : text ? [text] : DEFAULT_TEXTS;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [text, texts?.join('|')]);

  useEffect(() => {
    if (resolvedTexts.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % resolvedTexts.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs, resolvedTexts.length]);

  const currentText = resolvedTexts[index % resolvedTexts.length] ?? '';

  if (prefersReducedMotion) {
    return (
      <span
        className={`inline-flex items-center font-semibold text-[#1F2933] ${className} ${textClassName}`.trim()}
      >
        {currentText}
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center overflow-hidden ${className}`.trim()}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={`${index}-${currentText}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{
            opacity: 1,
            y: 0,
            backgroundPosition: ['120% 0%', '-120% 0%'],
          }}
          exit={{ opacity: 0, y: -6 }}
          transition={{
            opacity: { duration: 0.22 },
            y: { duration: 0.22, ease: 'easeOut' },
            backgroundPosition: {
              duration: 1.9,
              repeat: Infinity,
              ease: 'linear',
            },
          }}
          style={{
            backgroundImage:
              'linear-gradient(110deg, #6B7280 15%, #1F2933 40%, #D9480F 50%, #1F2933 60%, #6B7280 85%)',
            backgroundSize: '240% 100%',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
          }}
          className={`inline-block font-semibold ${textClassName}`.trim()}
        >
          {currentText}
        </motion.span>
      </AnimatePresence>
    </span>
  );
};
