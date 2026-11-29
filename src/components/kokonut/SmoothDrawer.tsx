import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

export interface SmoothDrawerProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  ariaLabelledBy?: string;
  ariaLabel?: string;
  closeOnBackdropClick?: boolean;
  closeOnEscape?: boolean;
  placement?: 'responsive' | 'center' | 'bottom';
  surfaceClassName?: string;
  maxWidthClassName?: string;
  backdropClassName?: string;
  showMobileHandle?: boolean;
  className?: string;
}

const PLACEMENT_CLASSES: Record<'responsive' | 'center' | 'bottom', string> = {
  responsive: 'items-end sm:items-center',
  center: 'items-center',
  bottom: 'items-end',
};

export const SmoothDrawer: React.FC<SmoothDrawerProps> = ({
  open,
  onClose,
  children,
  ariaLabelledBy,
  ariaLabel,
  closeOnBackdropClick = true,
  closeOnEscape = true,
  placement = 'responsive',
  surfaceClassName = 'bg-[#FFF8EF]',
  maxWidthClassName = 'max-w-md',
  backdropClassName = 'bg-[#1F2933]/55 backdrop-blur-xs',
  showMobileHandle = true,
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      panelRef.current?.focus();
    }, 10);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (closeOnEscape && e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
    };
  }, [closeOnEscape, onClose, open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="smooth-drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={
            prefersReducedMotion ? { duration: 0.01 } : { duration: 0.2, ease: 'easeOut' }
          }
          onClick={(e) => {
            if (closeOnBackdropClick && e.target === e.currentTarget) {
              onClose();
            }
          }}
          className={`fixed inset-0 z-50 flex justify-center p-4 ${PLACEMENT_CLASSES[placement]} ${backdropClassName}`.trim()}
          role="dialog"
          aria-modal="true"
          aria-labelledby={ariaLabelledBy}
          aria-label={!ariaLabelledBy ? ariaLabel : undefined}
        >
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            key="smooth-drawer-panel"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 36, scale: 0.97 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, y: 0, scale: 1 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 24, scale: 0.98 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0.01 }
                : { type: 'spring', stiffness: 380, damping: 30, mass: 0.85 }
            }
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${maxWidthClassName} rounded-[28px] ${surfaceClassName} p-6 shadow-2xl focus:outline-none ${className}`.trim()}
          >
            {showMobileHandle && (
              <div
                aria-hidden="true"
                className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#1F2933]/15 sm:hidden"
              />
            )}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
