import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

export interface CardFlipProps {
  front: React.ReactNode;
  back: React.ReactNode;
  flipped?: boolean;
  defaultFlipped?: boolean;
  onFlipChange?: (flipped: boolean) => void;
  flipOnClick?: boolean;
  ariaLabel?: string;
  frontLabel?: string;
  backLabel?: string;
  className?: string;
  faceClassName?: string;
}

/**
 * Accessible 3D spring flip card adapted from Kokonut `card-flip`.
 * Supports click and Enter/Space toggling, with crossfade fallback under reduced motion.
 */
export const CardFlip: React.FC<CardFlipProps> = ({
  front,
  back,
  flipped: controlledFlipped,
  defaultFlipped = false,
  onFlipChange,
  flipOnClick = true,
  ariaLabel,
  frontLabel = 'Card front, activate to flip',
  backLabel = 'Card back, activate to flip back',
  className = '',
  faceClassName = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [internalFlipped, setInternalFlipped] = useState(defaultFlipped);

  const isControlled = controlledFlipped !== undefined;
  const isFlipped = isControlled ? controlledFlipped : internalFlipped;

  const setFlipped = (next: boolean) => {
    if (!isControlled) {
      setInternalFlipped(next);
    }
    onFlipChange?.(next);
  };

  const toggleFlip = () => {
    setFlipped(!isFlipped);
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!flipOnClick) return;
    if (
      e.target instanceof HTMLElement &&
      e.target.closest('a,button,input,select,textarea,[data-no-flip="true"]')
    ) {
      return;
    }
    toggleFlip();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleFlip();
    }
  };

  const resolvedAriaLabel = ariaLabel ?? (isFlipped ? backLabel : frontLabel);

  if (prefersReducedMotion) {
    return (
      <div
        role="button"
        tabIndex={0}
        aria-pressed={isFlipped}
        aria-label={resolvedAriaLabel}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        className={`relative cursor-pointer select-none rounded-[22px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9480F] ${className}`.trim()}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isFlipped ? (
            <motion.div
              key="back"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.01 }}
              className={`h-full w-full ${faceClassName}`.trim()}
            >
              {back}
            </motion.div>
          ) : (
            <motion.div
              key="front"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.01 }}
              className={`h-full w-full ${faceClassName}`.trim()}
            >
              {front}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={isFlipped}
      aria-label={resolvedAriaLabel}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      style={{ perspective: 1000 }}
      className={`relative cursor-pointer select-none rounded-[22px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9480F] ${className}`.trim()}
    >
      <motion.div
        animate={{ rotateY: isFlipped ? 180 : 0 }}
        transition={{ type: 'spring', stiffness: 280, damping: 24, mass: 0.9 }}
        style={{ transformStyle: 'preserve-3d' }}
        className="grid w-full"
      >
        <div
          aria-hidden={isFlipped}
          style={{
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(0deg)',
          }}
          className={`col-start-1 row-start-1 w-full ${
            isFlipped ? 'pointer-events-none' : ''
          } ${faceClassName}`.trim()}
        >
          {front}
        </div>

        <div
          aria-hidden={!isFlipped}
          style={{
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)',
          }}
          className={`col-start-1 row-start-1 w-full ${
            !isFlipped ? 'pointer-events-none' : ''
          } ${faceClassName}`.trim()}
        >
          {back}
        </div>
      </motion.div>
    </div>
  );
};
