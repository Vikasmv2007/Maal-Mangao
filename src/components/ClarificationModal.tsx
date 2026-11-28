import React from 'react';
import { HelpCircle, X } from 'lucide-react';
import type { ClarificationRequest } from '../shared/types.ts';

interface ClarificationModalProps {
  clarification: ClarificationRequest;
  isBusy: boolean;
  onSelectOption: (option: string) => void;
  onDismiss: () => void;
}

export const ClarificationModal: React.FC<ClarificationModalProps> = ({
  clarification,
  isBusy,
  onSelectOption,
  onDismiss,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1F2933]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clarify-title"
    >
      <div className="w-full max-w-md rounded-[28px] bg-[#FFF8EF] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[18px] bg-[#D9480F]/12 text-[#D9480F]">
              <HelpCircle className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#D9480F]">Confirm item</p>
              <h2 id="clarify-title" className="text-2xl font-bold text-[#1F2933] leading-snug">
                {clarification.question}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close clarification"
            className="min-h-[56px] min-w-[56px] flex items-center justify-center rounded-[20px] bg-white text-[#6B7280] shadow-xs hover:text-[#1F2933]"
          >
            <X className="h-6 w-6" strokeWidth={1.75} />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3">
          {clarification.options.slice(0, 2).map((option) => (
            <button
              key={option}
              type="button"
              disabled={isBusy}
              onClick={() => onSelectOption(option)}
              className="min-h-[68px] w-full rounded-[22px] bg-[#D9480F] px-6 py-4 text-left text-xl font-bold text-white shadow-md hover:bg-[#B83B0A] active:scale-[0.98] disabled:opacity-60 transition-transform"
            >
              {option}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={isBusy}
          onClick={onDismiss}
          className="mt-4 min-h-[56px] w-full rounded-[20px] bg-white px-5 py-3 text-base font-semibold text-[#6B7280] shadow-xs hover:text-[#1F2933]"
        >
          Cancel · Phir se bolna hai
        </button>
      </div>
    </div>
  );
};
