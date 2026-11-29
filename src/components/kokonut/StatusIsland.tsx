import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronDown } from 'lucide-react';

export type StatusIslandTone = 'green' | 'saffron' | 'ink' | 'muted';

export interface StatusIslandProps {
  label: React.ReactNode;
  sublabel?: React.ReactNode;
  tone?: StatusIslandTone;
  pulseDot?: boolean;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  details?: React.ReactNode;
  expanded?: boolean;
  defaultExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  align?: 'left' | 'center' | 'right';
  ariaLabel?: string;
  className?: string;
  popoverClassName?: string;
}

const DOT_COLOR_MAP: Record<StatusIslandTone, string> = {
  green: 'bg-[#2F9E44]',
  saffron: 'bg-[#D9480F]',
  ink: 'bg-[#1F2933]',
  muted: 'bg-[#6B7280]',
};

const PULSE_COLOR_MAP: Record<StatusIslandTone, string> = {
  green: 'bg-[#2F9E44]/35',
  saffron: 'bg-[#D9480F]/35',
  ink: 'bg-[#1F2933]/25',
  muted: 'bg-[#6B7280]/25',
};

const ALIGN_MAP: Record<'left' | 'center' | 'right', string> = {
  left: 'left-0',
  center: 'left-1/2 -translate-x-1/2',
  right: 'right-0',
};

/**
 * Spring-animated expandable Dynamic Island status pill with optional details popover.
 */
export const StatusIsland: React.FC<StatusIslandProps> = ({
  label,
  sublabel,
  tone = 'green',
  pulseDot = false,
  icon,
  badge,
  details,
  expanded: controlledExpanded,
  defaultExpanded = false,
  onExpandedChange,
  align = 'center',
  ariaLabel,
  className = '',
  popoverClassName = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [internalExpanded, setInternalExpanded] = useState(defaultExpanded);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const hasDetails = Boolean(details);
  const isControlled = controlledExpanded !== undefined;
  const isExpanded = hasDetails
    ? isControlled
      ? controlledExpanded
      : internalExpanded
    : false;

  const setExpanded = (next: boolean) => {
    if (!isControlled) {
      setInternalExpanded(next);
    }
    onExpandedChange?.(next);
  };

  useEffect(() => {
    if (!isExpanded) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (rootRef.current && e.target instanceof Node && !rootRef.current.contains(e.target)) {
        setExpanded(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExpanded(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isExpanded]);

  const pillContent = (
    <>
      <span className="relative inline-flex h-2.5 w-2.5 shrink-0 items-center justify-center">
        {pulseDot && !prefersReducedMotion && (
          <motion.span
            aria-hidden="true"
            animate={{ scale: [1, 1.9, 1], opacity: [0.7, 0, 0.7] }}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
            className={`absolute inset-0 rounded-full ${PULSE_COLOR_MAP[tone]}`}
          />
        )}
        <span
          aria-hidden="true"
          className={`relative h-2 w-2 rounded-full ${DOT_COLOR_MAP[tone]}`}
        />
      </span>

      {icon && <span className="inline-flex shrink-0 items-center">{icon}</span>}

      <span className="min-w-0 truncate text-xs font-bold text-[#1F2933] sm:text-sm">
        {label}
      </span>

      {sublabel && (
        <span className="hidden min-w-0 truncate text-xs font-medium text-[#6B7280] sm:inline">
          {sublabel}
        </span>
      )}

      {badge !== undefined && badge !== null && (
        <span className="shrink-0 rounded-full bg-[#FFF8EF] border border-[#1F2933]/10 px-2 py-0.5 text-[11px] font-bold text-[#1F2933] tabular-nums">
          {badge}
        </span>
      )}

      {hasDetails && (
        <ChevronDown
          aria-hidden="true"
          strokeWidth={2}
          className={`h-3.5 w-3.5 shrink-0 text-[#6B7280] transition-transform ${
            isExpanded ? 'rotate-180' : ''
          }`}
        />
      )}
    </>
  );

  const hasDisplayOverride =
    /(?:^|\s)(?:hidden|block|inline-block|flex|inline-flex|grid|inline-grid)(?:\s|$)/.test(
      className
    );
  const rootDisplayClass = hasDisplayOverride ? '' : 'inline-flex';

  return (
    <div
      ref={rootRef}
      className={`relative ${rootDisplayClass} max-w-full min-w-0 ${className}`.trim()}
    >
      <motion.div
        layout={!prefersReducedMotion}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { type: 'spring', stiffness: 420, damping: 32 }
        }
        className="min-w-0 max-w-full"
      >
        {hasDetails ? (
          <button
            type="button"
            onClick={() => setExpanded(!isExpanded)}
            aria-expanded={isExpanded}
            aria-label={ariaLabel}
            className={`inline-flex min-h-[40px] min-w-0 max-w-full items-center gap-2 rounded-full border px-3.5 py-1.5 shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9480F] ${
              isExpanded
                ? 'border-[#D9480F]/35 bg-[#FFF8EF]'
                : 'border-[#1F2933]/10 bg-white/95 hover:bg-[#FFF8EF]'
            }`}
          >
            {pillContent}
          </button>
        ) : (
          <div className="inline-flex min-h-[38px] min-w-0 max-w-full items-center gap-2 rounded-full border border-[#1F2933]/10 bg-white/95 px-3.5 py-1.5 shadow-xs">
            {pillContent}
          </div>
        )}
      </motion.div>

      <AnimatePresence>
        {isExpanded && details && (
          <motion.div
            key="status-island-popover"
            initial={
              prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }
            }
            animate={
              prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }
            }
            exit={
              prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0.01 }
                : { type: 'spring', stiffness: 420, damping: 30 }
            }
            className={`absolute top-full z-40 mt-2 w-64 rounded-[20px] border border-[#1F2933]/10 bg-white p-3.5 text-left shadow-xl sm:w-72 ${ALIGN_MAP[align]} ${popoverClassName}`.trim()}
          >
            {details}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
