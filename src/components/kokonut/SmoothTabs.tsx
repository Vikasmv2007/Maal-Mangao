import React, { useId, useRef } from 'react';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';

export type SmoothTabsVariant =
  | 'cream-white'
  | 'saffron'
  | 'ink'
  | 'underline'
  | 'bottom-nav';

export type SmoothTabsSize = 'sm' | 'md' | 'lg';

export interface SmoothTabItem<T extends string = string> {
  id: T;
  label: React.ReactNode;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  disabled?: boolean;
  ariaLabel?: string;
}

export interface SmoothTabsProps<T extends string = string> {
  items: ReadonlyArray<SmoothTabItem<T>>;
  value: T;
  onChange: (value: T) => void;
  layoutId?: string;
  variant?: SmoothTabsVariant;
  size?: SmoothTabsSize;
  layoutMode?: 'inline' | 'wrap' | 'grid';
  columns?: 2 | 3 | 4;
  ariaLabel?: string;
  className?: string;
  tabClassName?: string;
  activeTabClassName?: string;
  inactiveTabClassName?: string;
  indicatorClassName?: string;
}

const VARIANT_STYLES: Record<
  SmoothTabsVariant,
  {
    track: string;
    indicator: string;
    activeText: string;
    inactiveText: string;
  }
> = {
  'cream-white': {
    track: 'rounded-[20px] bg-[#FFF8EF] p-1.5',
    indicator: 'rounded-[16px] bg-white shadow-xs',
    activeText: 'text-[#1F2933]',
    inactiveText: 'text-[#6B7280] hover:text-[#1F2933]',
  },
  saffron: {
    track: 'rounded-[22px] bg-[#FFF8EF] p-1.5',
    indicator: 'rounded-[18px] bg-[#D9480F] shadow-sm',
    activeText: 'text-white',
    inactiveText: 'text-[#6B7280] hover:text-[#1F2933]',
  },
  ink: {
    track: 'rounded-[18px] bg-[#FFF8EF] p-1.5',
    indicator: 'rounded-[14px] bg-[#1F2933] shadow-xs',
    activeText: 'text-white',
    inactiveText: 'text-[#6B7280] hover:text-[#1F2933]',
  },
  underline: {
    track: 'gap-5 bg-transparent p-0',
    indicator: 'bottom-0 left-0 right-0 h-[2.5px] rounded-full bg-[#D9480F]',
    activeText: 'text-[#D9480F]',
    inactiveText: 'text-[#6B7280] hover:text-[#1F2933]',
  },
  'bottom-nav': {
    track: 'bg-transparent p-0',
    indicator: 'top-0 left-3 right-3 h-[3px] rounded-b-full bg-[#D9480F]',
    activeText: 'text-[#D9480F]',
    inactiveText: 'text-[#6B7280] hover:text-[#1F2933]',
  },
};

const SIZE_CLASSES: Record<SmoothTabsSize, string> = {
  sm: 'min-h-[42px] px-3 py-1.5 text-xs font-bold',
  md: 'min-h-[48px] px-4 py-2 text-sm font-semibold',
  lg: 'min-h-[52px] px-4 py-2.5 text-base font-bold',
};

const GRID_COL_CLASSES: Record<2 | 3 | 4, string> = {
  2: 'grid grid-cols-2 gap-1.5',
  3: 'grid grid-cols-3 gap-1',
  4: 'grid grid-cols-4 gap-1.5',
};

export function SmoothTabs<T extends string = string>({
  items,
  value,
  onChange,
  layoutId,
  variant = 'saffron',
  size = 'md',
  layoutMode = 'inline',
  columns = 2,
  ariaLabel = 'Tabs',
  className = '',
  tabClassName = '',
  activeTabClassName = '',
  inactiveTabClassName = '',
  indicatorClassName = '',
}: SmoothTabsProps<T>) {
  const prefersReducedMotion = useReducedMotion();
  const autoId = useId();
  const resolvedLayoutId = layoutId ?? `smooth-tabs-${autoId}`;
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const styles = VARIANT_STYLES[variant];
  const isUnderline = variant === 'underline' || variant === 'bottom-nav';

  const containerLayout =
    layoutMode === 'grid'
      ? GRID_COL_CLASSES[columns]
      : layoutMode === 'wrap'
        ? 'flex flex-wrap items-center gap-1.5'
        : 'inline-flex items-center gap-1.5';

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const enabledIndices = items
      .map((item, idx) => (item.disabled ? -1 : idx))
      .filter((idx) => idx >= 0);
    if (enabledIndices.length === 0) return;

    const currentIndex = items.findIndex((item) => item.id === value);
    const currentPos = Math.max(0, enabledIndices.indexOf(currentIndex));

    let nextPos: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextPos = (currentPos + 1) % enabledIndices.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextPos = (currentPos - 1 + enabledIndices.length) % enabledIndices.length;
    } else if (e.key === 'Home') {
      nextPos = 0;
    } else if (e.key === 'End') {
      nextPos = enabledIndices.length - 1;
    }

    if (nextPos === null) return;
    e.preventDefault();
    const targetIdx = enabledIndices[nextPos];
    const targetItem = items[targetIdx];
    if (targetItem) {
      onChange(targetItem.id);
      tabRefs.current[targetIdx]?.focus();
    }
  };

  return (
    <LayoutGroup id={resolvedLayoutId}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        onKeyDown={handleKeyDown}
        className={`${containerLayout} ${styles.track} ${className}`.trim()}
      >
        {items.map((item, idx) => {
          const isActive = item.id === value;
          const sizeCls =
            variant === 'bottom-nav'
              ? 'min-h-[56px] flex-col gap-0.5 px-2 py-1 text-xs font-semibold'
              : variant === 'underline'
                ? 'min-h-[44px] px-1 py-2 text-sm font-semibold'
                : SIZE_CLASSES[size];

          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={item.ariaLabel}
              disabled={item.disabled}
              tabIndex={isActive ? 0 : -1}
              onClick={() => {
                if (!item.disabled) onChange(item.id);
              }}
              className={`relative inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 select-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9480F] disabled:opacity-50 ${sizeCls} ${
                isActive
                  ? `${styles.activeText} ${activeTabClassName}`
                  : `${styles.inactiveText} ${inactiveTabClassName}`
              } ${tabClassName}`.trim()}
            >
              {isActive && (
                <motion.span
                  layoutId={resolvedLayoutId}
                  aria-hidden="true"
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 460, damping: 34, mass: 0.8 }
                  }
                  className={`pointer-events-none absolute ${
                    isUnderline ? styles.indicator : `inset-0 ${styles.indicator}`
                  } ${indicatorClassName}`.trim()}
                />
              )}
              {item.icon && (
                <span className="relative z-10 inline-flex shrink-0 items-center">
                  {item.icon}
                </span>
              )}
              <span className="relative z-10">{item.label}</span>
              {item.badge !== undefined && item.badge !== null && (
                <span
                  className={`relative z-10 tabular-nums text-xs font-bold ${
                    isActive && (variant === 'saffron' || variant === 'ink')
                      ? 'text-white/90'
                      : 'text-[#6B7280]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}
