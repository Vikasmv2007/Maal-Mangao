import React, { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export interface TypingTextProps {
  text?: string;
  texts?: ReadonlyArray<string>;
  typingSpeedMs?: number;
  deletingSpeedMs?: number;
  pauseAfterTypeMs?: number;
  loop?: boolean;
  showCursor?: boolean;
  cursorClassName?: string;
  as?: 'span' | 'p' | 'div' | 'h1' | 'h2' | 'h3';
  className?: string;
}

function splitGraphemes(input: string): string[] {
  if (!input) return [];
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const SegmenterCtor = (
      Intl as unknown as {
        Segmenter: new (
          locale?: string,
          opts?: { granularity: 'grapheme' }
        ) => { segment: (s: string) => Iterable<{ segment: string }> };
      }
    ).Segmenter;
    const segmenter = new SegmenterCtor(undefined, { granularity: 'grapheme' });
    return Array.from(segmenter.segment(input), (seg) => seg.segment);
  }
  return Array.from(input);
}

/**
 * Grapheme-safe multilingual typewriter for Kannada, Devanagari, Tamil, and English phrases.
 */
export const TypingText: React.FC<TypingTextProps> = ({
  text,
  texts,
  typingSpeedMs = 46,
  deletingSpeedMs = 24,
  pauseAfterTypeMs = 1700,
  loop = true,
  showCursor = true,
  cursorClassName = '',
  as = 'span',
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const phrases = useMemo(() => {
    if (texts && texts.length > 0) return [...texts];
    return text ? [text] : [''];
  }, [text, texts]);

  const phrasesKey = phrases.join('\u0000');
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [graphemeCount, setGraphemeCount] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setPhraseIndex(0);
    setGraphemeCount(0);
    setIsDeleting(false);
  }, [phrasesKey]);

  const activePhrase = phrases[phraseIndex % phrases.length] ?? '';
  const graphemes = useMemo(() => splitGraphemes(activePhrase), [activePhrase]);

  useEffect(() => {
    if (prefersReducedMotion) {
      if (phrases.length <= 1) return;
      const timer = window.setInterval(() => {
        setPhraseIndex((prev) => {
          const next = prev + 1;
          if (next >= phrases.length) {
            return loop ? 0 : prev;
          }
          return next;
        });
      }, pauseAfterTypeMs + 1400);
      return () => window.clearInterval(timer);
    }

    const total = graphemes.length;
    const isSinglePhrase = phrases.length <= 1;

    if (!isDeleting && graphemeCount < total) {
      const timer = window.setTimeout(() => {
        setGraphemeCount((c) => c + 1);
      }, typingSpeedMs);
      return () => window.clearTimeout(timer);
    }

    if (!isDeleting && graphemeCount >= total) {
      if (isSinglePhrase && !loop) return;
      if (!loop && phraseIndex >= phrases.length - 1) return;
      const timer = window.setTimeout(() => {
        if (isSinglePhrase) {
          setGraphemeCount(0);
        } else {
          setIsDeleting(true);
        }
      }, pauseAfterTypeMs);
      return () => window.clearTimeout(timer);
    }

    if (isDeleting && graphemeCount > 0) {
      const timer = window.setTimeout(() => {
        setGraphemeCount((c) => Math.max(0, c - 1));
      }, deletingSpeedMs);
      return () => window.clearTimeout(timer);
    }

    if (isDeleting && graphemeCount === 0) {
      setIsDeleting(false);
      setPhraseIndex((prev) => (prev + 1) % phrases.length);
    }
  }, [
    deletingSpeedMs,
    graphemeCount,
    graphemes.length,
    isDeleting,
    loop,
    pauseAfterTypeMs,
    phraseIndex,
    phrases.length,
    prefersReducedMotion,
    typingSpeedMs,
  ]);

  const Tag = as;
  const visibleText = prefersReducedMotion
    ? activePhrase
    : graphemes.slice(0, graphemeCount).join('');

  return (
    <Tag className={`inline-flex items-baseline ${className}`.trim()}>
      <span>{visibleText}</span>
      {showCursor && !prefersReducedMotion && (
        <motion.span
          aria-hidden="true"
          animate={{ opacity: [1, 0, 1] }}
          transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
          className={`ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[0.1em] rounded-full bg-[#D9480F] ${cursorClassName}`.trim()}
        />
      )}
    </Tag>
  );
};
