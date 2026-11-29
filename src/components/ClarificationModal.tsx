import React, { useEffect } from 'react';
import { ArrowRight, HelpCircle, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { getCategoryMeta, SmoothDrawer } from './kokonut/index.ts';
import { KIRANA_CATALOG, type KiranaItemEntry } from '../shared/kiranaCatalog.ts';
import type { ClarificationRequest } from '../shared/types.ts';

export interface ClarificationModalProps {
  clarification: ClarificationRequest;
  isBusy: boolean;
  onSelectOption: (option: string) => void;
  onDismiss: () => void;
}

function findCatalogEntry(optionName: string): KiranaItemEntry | null {
  const normalized = optionName.trim().toLowerCase();
  if (!normalized) return null;

  for (const entry of KIRANA_CATALOG) {
    if (entry.name.toLowerCase() === normalized) return entry;
    if (entry.aliases.some((alias) => alias.toLowerCase() === normalized)) {
      return entry;
    }
  }

  let bestEntry: KiranaItemEntry | null = null;
  let bestLen = 0;

  for (const entry of KIRANA_CATALOG) {
    const candidates = [entry.name.toLowerCase(), ...entry.aliases.map((a) => a.toLowerCase())];
    for (const candidate of candidates) {
      if (candidate.length < 3) continue;
      if (normalized.includes(candidate) && candidate.length > bestLen) {
        bestEntry = entry;
        bestLen = candidate.length;
      }
    }
  }

  return bestEntry;
}

export const ClarificationModal: React.FC<ClarificationModalProps> = ({
  clarification,
  isBusy,
  onSelectOption,
  onDismiss,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const options = clarification.options.slice(0, 2);
  const optionOne = options[0];
  const optionTwo = options[1];

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isBusy) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const target = e.target instanceof HTMLElement ? e.target : null;
      if (
        target &&
        (target.closest('input, select, textarea, [contenteditable="true"]') ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === '1' && optionOne) {
        e.preventDefault();
        onSelectOption(optionOne);
      } else if (e.key === '2' && optionTwo) {
        e.preventDefault();
        onSelectOption(optionTwo);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isBusy, onSelectOption, optionOne, optionTwo]);

  return (
    <SmoothDrawer
      open={true}
      onClose={onDismiss}
      placement="responsive"
      surfaceClassName="bg-[#FFF8EF] border border-[#1F2933]/[0.08]"
      maxWidthClassName="max-w-md"
      backdropClassName="bg-[#1F2933]/55 backdrop-blur-xs"
      ariaLabelledBy="clarify-title"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[18px] border border-[#D9480F]/15 bg-[#D9480F]/12 text-[#D9480F]">
            <HelpCircle className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#D9480F]">Confirm item</p>
            <h2
              id="clarify-title"
              className="text-2xl font-bold tracking-[-0.02em] text-[#1F2933] leading-snug"
            >
              {clarification.question}
            </h2>
          </div>
        </div>
        <motion.button
          type="button"
          onClick={onDismiss}
          aria-label="Close clarification"
          whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { type: 'spring', stiffness: 500, damping: 30 }
          }
          className="min-h-[56px] min-w-[56px] flex items-center justify-center rounded-[20px] border border-[#1F2933]/[0.08] bg-white text-[#6B7280] shadow-xs hover:bg-stone-50 hover:text-[#1F2933] transition-colors"
        >
          <X className="h-6 w-6" strokeWidth={1.75} />
        </motion.button>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3">
        {options.map((option, index) => {
          const meta = getCategoryMeta(option);
          const catalogEntry = findCatalogEntry(option);
          const CategoryIcon = meta.icon;
          const unitHint = catalogEntry?.defaultUnit
            ? `${meta.category} · Unit: ${catalogEntry.defaultUnit}`
            : meta.category;

          return (
            <motion.button
              key={option}
              type="button"
              disabled={isBusy}
              onClick={() => onSelectOption(option)}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : {
                      delay: 0.05 + index * 0.06,
                      type: 'spring',
                      stiffness: 440,
                      damping: 30,
                    }
              }
              whileTap={prefersReducedMotion || isBusy ? undefined : { scale: 0.98 }}
              className="group min-h-[72px] w-full rounded-[22px] bg-[#D9480F] px-4 py-3.5 text-left text-white shadow-md hover:bg-[#B83B0A] disabled:opacity-60 transition-colors flex items-center justify-between gap-3"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <span
                  aria-hidden="true"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-white shadow-xs"
                >
                  <CategoryIcon
                    className={`h-5 w-5 ${meta.iconClassName}`}
                    strokeWidth={1.85}
                  />
                </span>
                <div className="min-w-0">
                  <span className="block text-lg sm:text-xl font-bold leading-snug text-white">
                    {option}
                  </span>
                  <span className="mt-0.5 block text-xs font-medium text-white/85">
                    {unitHint}
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <kbd className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-[8px] border border-white/30 bg-white/18 px-2 text-xs font-bold text-white tabular-nums shadow-[0_2px_0_rgba(31,41,51,0.18)]">
                  {index + 1}
                </kbd>
                <ArrowRight
                  className="h-5 w-5 text-white/90 transition-transform group-hover:translate-x-0.5"
                  strokeWidth={2.25}
                  aria-hidden="true"
                />
              </div>
            </motion.button>
          );
        })}
      </div>

      <motion.button
        type="button"
        disabled={isBusy}
        onClick={onDismiss}
        whileTap={prefersReducedMotion || isBusy ? undefined : { scale: 0.98 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { type: 'spring', stiffness: 500, damping: 30 }
        }
        className="mt-4 min-h-[56px] w-full rounded-[20px] border border-[#1F2933]/[0.08] bg-white px-5 py-3 text-base font-semibold text-[#6B7280] shadow-xs hover:bg-stone-50 hover:text-[#1F2933] disabled:opacity-60 transition-colors"
      >
        Cancel · Phir se bolna hai
      </motion.button>

      <p className="mt-2.5 hidden sm:block text-center text-xs font-medium text-[#6B7280]">
        Press <kbd className="font-bold text-[#1F2933]">1</kbd> or{' '}
        <kbd className="font-bold text-[#1F2933]">2</kbd> to quick-pick ·{' '}
        <kbd className="font-bold text-[#1F2933]">Esc</kbd> to cancel
      </p>
    </SmoothDrawer>
  );
};
