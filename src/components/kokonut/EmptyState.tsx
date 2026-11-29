import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ShoppingBasket } from 'lucide-react';

export type EmptyStateActionVariant = 'primary' | 'secondary';

export interface EmptyStateAction {
  label: React.ReactNode;
  onClick: () => void;
  icon?: React.ReactNode;
  variant?: EmptyStateActionVariant;
  ariaLabel?: string;
}

export interface EmptyStateProps {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  actions?: EmptyStateAction[];
  compact?: boolean;
  className?: string;
}

const ACTION_CLASSES: Record<EmptyStateActionVariant, string> = {
  primary:
    'bg-[#D9480F] text-white shadow-sm hover:bg-[#B83B0A]',
  secondary:
    'border border-[#1F2933]/12 bg-white text-[#1F2933] shadow-xs hover:bg-[#FFF8EF]',
};

export const EmptyState: React.FC<EmptyStateProps> = ({
  eyebrow,
  title,
  description,
  icon,
  actions = [],
  compact = false,
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const cardSize = compact ? 'h-11 w-[72px]' : 'h-14 w-24';
  const iconSize = compact ? 'h-5 w-5' : 'h-6 w-6';

  const enter = (delay: number, rotate: number, fromY: number) =>
    prefersReducedMotion
      ? { initial: false as const, animate: { opacity: 1, y: 0, rotate } }
      : {
          initial: { opacity: 0, y: fromY, rotate: rotate * 0.4 },
          animate: { opacity: 1, y: 0, rotate },
          transition: {
            duration: 0.34,
            delay,
            ease: [0.22, 1, 0.36, 1] as const,
          },
        };

  const back = enter(0.02, -10, 8);
  const middle = enter(0.07, 8, 6);
  const front = enter(0.12, 0, 12);

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : { duration: 0.3, ease: [0.22, 1, 0.36, 1] }
      }
      className={`flex flex-col items-center rounded-[24px] border border-dashed border-[#1F2933]/15 bg-white/75 text-center ${
        compact ? 'px-4 py-6' : 'px-5 py-9 sm:px-8 sm:py-12'
      } ${className}`.trim()}
    >
      <div
        aria-hidden="true"
        className={`relative ${compact ? 'mb-3 h-16 w-24' : 'mb-5 h-20 w-32'}`}
      >
        <motion.span
          {...back}
          className={`absolute inset-0 m-auto rounded-[18px] border border-[#1F2933]/10 bg-[#FFF8EF] ${cardSize}`}
        />
        <motion.span
          {...middle}
          className={`absolute inset-0 m-auto rounded-[18px] border border-[#D9480F]/20 bg-[#D9480F]/10 ${cardSize}`}
        />
        <motion.span
          {...front}
          className={`absolute inset-0 m-auto flex items-center justify-center rounded-[18px] border border-[#1F2933]/10 bg-white text-[#D9480F] shadow-sm ${cardSize}`}
        >
          {icon ?? <ShoppingBasket className={iconSize} strokeWidth={1.75} />}
        </motion.span>
      </div>

      {eyebrow && (
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#D9480F]">
          {eyebrow}
        </p>
      )}
      <p
        className={`font-bold tracking-[-0.01em] text-[#1F2933] text-balance ${
          compact ? 'mt-1 text-lg' : 'mt-1.5 text-xl sm:text-2xl'
        }`}
      >
        {title}
      </p>
      {description && (
        <p
          className={`mx-auto max-w-md font-medium text-[#6B7280] ${
            compact ? 'mt-1.5 text-sm' : 'mt-2 text-sm sm:text-base'
          }`}
        >
          {description}
        </p>
      )}

      {actions.length > 0 && (
        <div className="mt-5 flex w-full flex-wrap items-center justify-center gap-2.5">
          {actions.map((action, index) => (
            <motion.button
              key={index}
              type="button"
              onClick={action.onClick}
              aria-label={action.ariaLabel}
              whileHover={prefersReducedMotion ? undefined : { y: -1 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 450, damping: 28 }
              }
              className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[16px] px-5 py-2.5 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9480F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFF8EF] ${
                ACTION_CLASSES[action.variant ?? (index === 0 ? 'primary' : 'secondary')]
              }`}
            >
              {action.icon}
              <span>{action.label}</span>
            </motion.button>
          ))}
        </div>
      )}
    </motion.div>
  );
};
