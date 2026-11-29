import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { CircleAlert, CircleCheck, Info, WifiOff, X } from 'lucide-react';

export type InlineAlertTone = 'danger' | 'success' | 'info' | 'offline';

export interface InlineAlertProps {
  tone?: InlineAlertTone;
  title?: React.ReactNode;
  children?: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
  role?: 'alert' | 'status' | 'note';
  className?: string;
}

const TONE_STYLES: Record<
  InlineAlertTone,
  { container: string; icon: string; title: string; defaultRole: 'alert' | 'status' }
> = {
  danger: {
    container: 'border-[#D9480F]/25 bg-[#D9480F]/[0.07]',
    icon: 'bg-[#D9480F] text-white',
    title: 'text-[#B83B0A]',
    defaultRole: 'alert',
  },
  success: {
    container: 'border-[#2F9E44]/25 bg-[#2F9E44]/[0.08]',
    icon: 'bg-[#2F9E44] text-white',
    title: 'text-[#278539]',
    defaultRole: 'status',
  },
  info: {
    container: 'border-[#1F2933]/12 bg-[#FFF8EF]',
    icon: 'bg-[#1F2933] text-white',
    title: 'text-[#1F2933]',
    defaultRole: 'status',
  },
  offline: {
    container: 'border-[#6B7280]/25 bg-[#6B7280]/[0.08]',
    icon: 'bg-[#6B7280] text-white',
    title: 'text-[#1F2933]',
    defaultRole: 'status',
  },
};

const DEFAULT_ICONS: Record<InlineAlertTone, React.ReactNode> = {
  danger: <CircleAlert className="h-4 w-4" strokeWidth={2} aria-hidden="true" />,
  success: <CircleCheck className="h-4 w-4" strokeWidth={2} aria-hidden="true" />,
  info: <Info className="h-4 w-4" strokeWidth={2} aria-hidden="true" />,
  offline: <WifiOff className="h-4 w-4" strokeWidth={2} aria-hidden="true" />,
};

export const InlineAlert: React.FC<InlineAlertProps> = ({
  tone = 'info',
  title,
  children,
  icon,
  action,
  onDismiss,
  dismissLabel = 'Dismiss notice',
  role,
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const styles = TONE_STYLES[tone];
  const resolvedRole = role ?? styles.defaultRole;

  return (
    <motion.div
      layout={!prefersReducedMotion}
      initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
      }
      role={resolvedRole}
      aria-live={resolvedRole === 'alert' ? 'assertive' : 'polite'}
      className={`flex items-start gap-3 rounded-[18px] border px-3.5 py-3 ${styles.container} ${className}`.trim()}
    >
      <span
        className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${styles.icon}`}
      >
        {icon ?? DEFAULT_ICONS[tone]}
      </span>

      <div className="min-w-0 flex-1">
        {title && <p className={`text-sm font-bold ${styles.title}`}>{title}</p>}
        {children && (
          <div
            className={`text-sm font-medium text-[#1F2933]/80 ${
              title ? 'mt-0.5' : ''
            }`}
          >
            {children}
          </div>
        )}
        {action && <div className="mt-2.5">{action}</div>}
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={dismissLabel}
          className="-m-1.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#6B7280] transition-colors hover:bg-[#1F2933]/[0.06] hover:text-[#1F2933] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9480F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFF8EF]"
        >
          <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        </button>
      )}
    </motion.div>
  );
};
